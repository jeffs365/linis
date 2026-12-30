import { mergeHouseholdData, normalizeHouseholdKey } from '../../../src/syncEngine.ts';
import { parseBackup } from '../../../src/backup.ts';
import type { SyncPayload } from '../../../src/types.ts';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta: { changes: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Env {
  LINIS_DB: D1Database;
}

interface EventContext {
  request: Request;
  env: Env;
  params: { key?: string };
}

const MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KB ceiling
const MAX_WRITE_ATTEMPTS = 32;

interface HouseholdRow {
  payload: string;
  updated_at: string;
  revision: number;
  deleted_at: string | null;
}

function isAllowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (
    origin === 'https://linis.jeffs.ph' ||
    origin === 'capacitor://localhost' ||
    origin === 'https://localhost' ||
    /^http:\/\/localhost(:\d+)?$/.test(origin) ||
    /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin) ||
    /^http:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin)
  ) {
    return origin;
  }
  return null;
}

function corsHeaders(request: Request): Record<string, string> {
  const allowed = isAllowedOrigin(request.headers.get('Origin'));
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (allowed) {
    headers['Access-Control-Allow-Origin'] = allowed;
  }
  return headers;
}

function jsonResponse(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isValidSyncPayload(val: unknown): val is SyncPayload {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const p = val as Record<string, unknown>;
  if (!p.dailyCleanlinessHistory || typeof p.dailyCleanlinessHistory !== 'object' ||
      Array.isArray(p.dailyCleanlinessHistory)) return false;
  try {
    parseBackup({ ...p, settings: {} });
    return true;
  } catch {
    return false;
  }
}

export async function onRequest(context: EventContext): Promise<Response> {
  const { request, env, params } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  const normalizedKey = normalizeHouseholdKey(String(params.key ?? ''));
  if (!normalizedKey) {
    return jsonResponse(request, { error: 'Invalid household key format' }, 400);
  }

  if (!env.LINIS_DB) {
    return jsonResponse(request, { error: 'Sync database not bound yet' }, 503);
  }

  const keyHash = await sha256Hex(normalizedKey);
  const db = env.LINIS_DB;
  const readHousehold = () =>
    db.prepare('SELECT payload, updated_at, revision, deleted_at FROM households WHERE key_hash = ?')
      .bind(keyHash)
      .first<HouseholdRow>();

  if (request.method === 'GET') {
    const row = await readHousehold();
    if (!row) {
      return jsonResponse(request, { error: 'Household not found' }, 404);
    }
    if (row.deleted_at) return jsonResponse(request, { error: 'This household invite was revoked' }, 410);

    try {
      const payload = JSON.parse(row.payload) as SyncPayload;
      return jsonResponse(request, { payload, updatedAt: row.updated_at }, 200);
    } catch {
      return jsonResponse(request, { error: 'Corrupt cloud household record' }, 500);
    }
  }

  if (request.method === 'POST') {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_PAYLOAD_BYTES) {
      return jsonResponse(request, { error: 'Household payload exceeds 256 KB limit' }, 413);
    }

    let incoming: unknown;
    try {
      incoming = JSON.parse(rawBody);
    } catch {
      return jsonResponse(request, { error: 'Invalid JSON body' }, 400);
    }

    const candidate =
      incoming && typeof incoming === 'object' && 'payload' in (incoming as Record<string, unknown>)
        ? (incoming as { payload: unknown }).payload
        : incoming;

    if (!isValidSyncPayload(candidate)) {
      return jsonResponse(request, { error: 'Invalid household payload structure' }, 400);
    }

    for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
      const existing = await readHousehold();
      if (existing?.deleted_at) {
        return jsonResponse(request, { error: 'This household invite was revoked' }, 410);
      }
      let merged = candidate;
      if (existing) {
        try {
          const stored: unknown = JSON.parse(existing.payload);
          if (!isValidSyncPayload(stored)) throw new Error('Invalid stored household');
          merged = mergeHouseholdData(stored, candidate);
        } catch {
          return jsonResponse(request, { error: 'Corrupt cloud household record' }, 500);
        }
      }
      const serialized = JSON.stringify(merged);
      const sizeBytes = new TextEncoder().encode(serialized).byteLength;
      if (sizeBytes > MAX_PAYLOAD_BYTES) {
        return jsonResponse(request, { error: 'Merged household payload exceeds 256 KB limit' }, 413);
      }
      const updatedAt = new Date().toISOString();
      // A stale writer must re-read and merge the winner before it can save.
      const write = existing
        ? db.prepare(`UPDATE households SET payload = ?, updated_at = ?, size_bytes = ?, revision = revision + 1
            WHERE key_hash = ? AND revision = ? AND deleted_at IS NULL`)
            .bind(serialized, updatedAt, sizeBytes, keyHash, existing.revision)
        : db.prepare(`INSERT INTO households (key_hash, payload, updated_at, size_bytes)
            VALUES (?, ?, ?, ?) ON CONFLICT(key_hash) DO NOTHING`)
            .bind(keyHash, serialized, updatedAt, sizeBytes);
      const result = await write.run();
      if (result.success && result.meta.changes === 1) {
        return jsonResponse(request, { payload: merged, updatedAt }, 200);
      }
    }
    return jsonResponse(request, { error: 'Household changed during sync. Try again.' }, 409);
  }

  if (request.method === 'DELETE') {
    const deletedAt = new Date().toISOString();
    await db.prepare(`INSERT INTO households (key_hash, payload, updated_at, size_bytes, deleted_at)
      VALUES (?, '{}', ?, 0, ?)
      ON CONFLICT(key_hash) DO UPDATE SET payload = '{}', updated_at = excluded.updated_at,
        size_bytes = 0, deleted_at = excluded.deleted_at, revision = households.revision + 1`)
      .bind(keyHash, deletedAt, deletedAt)
      .run();
    return jsonResponse(request, { deleted: true }, 200);
  }

  return jsonResponse(request, { error: 'Method not allowed' }, 405);
}
