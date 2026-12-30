import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { mergeHouseholdData, normalizeHouseholdKey } from './src/syncEngine.ts';
import type { SyncPayload } from './src/types.ts';

function collectFiles(entryPath: string, rootDir: string, out: string[]): void {
  const st = statSync(entryPath, { throwIfNoEntry: false });
  if (!st) return;
  if (st.isFile()) {
    out.push(relative(rootDir, entryPath).split('\\').join('/'));
    return;
  }
  if (!st.isDirectory()) return;
  const entries = readdirSync(entryPath).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of entries) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    collectFiles(join(entryPath, name), repoRootSafe(rootDir), out);
  }
}

function repoRootSafe(dir: string): string {
  return dir;
}

function computeWebSourceHash(): string {
  const repoRoot = __dirname;
  const files: string[] = [];
  for (const target of [
    resolve(__dirname, 'src'),
    resolve(__dirname, 'index.html'),
    resolve(__dirname, 'package.json'),
  ]) {
    collectFiles(target, repoRoot, files);
  }
  files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const hash = createHash('sha256');
  for (const relPath of files) {
    hash.update(relPath);
    hash.update('\0');
    hash.update(readFileSync(join(repoRoot, relPath)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function createLocalSyncMiddleware(): (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
) => void {
  const store = new Map<string, { payload: SyncPayload; updatedAt: string }>();
  const revoked = new Set<string>();

  const sendJson = (res: ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.end(JSON.stringify(body));
  };

  return (req, res, next) => {
    const rawUrl = (req.url || '').split('?')[0];
    if (!rawUrl.startsWith('/api/sync/')) {
      next();
      return;
    }

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.end();
      return;
    }

    const rawKey = decodeURIComponent(rawUrl.slice('/api/sync/'.length));
    const key = normalizeHouseholdKey(rawKey);
    if (!key) {
      sendJson(res, 400, { error: 'Invalid household key format' });
      return;
    }
    const keyHash = createHash('sha256').update(key).digest('hex');

    if (revoked.has(keyHash) && req.method !== 'DELETE') {
      sendJson(res, 410, { error: 'This household invite was revoked' });
      return;
    }

    if (req.method === 'GET') {
      const entry = store.get(keyHash);
      if (!entry) {
        sendJson(res, 404, { error: 'Household not found' });
        return;
      }
      sendJson(res, 200, entry);
      return;
    }

    if (req.method === 'DELETE') {
      store.delete(keyHash);
      revoked.add(keyHash);
      sendJson(res, 200, { deleted: true });
      return;
    }

    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        if (revoked.has(keyHash)) {
          sendJson(res, 410, { error: 'This household invite was revoked' });
          return;
        }
        try {
          const bodyStr = Buffer.concat(chunks).toString('utf8');
          if (bodyStr.length > 256 * 1024) {
            sendJson(res, 413, { error: 'Payload exceeds 256 KB limit' });
            return;
          }
          const parsed = JSON.parse(bodyStr) as { payload?: SyncPayload } | SyncPayload;
          const incoming =
            parsed && typeof parsed === 'object' && 'payload' in parsed && parsed.payload
              ? parsed.payload
              : (parsed as SyncPayload);
          const existing = store.get(keyHash);
          const merged = existing ? mergeHouseholdData(existing.payload, incoming) : incoming;
          const updatedAt = new Date().toISOString();
          store.set(keyHash, { payload: merged, updatedAt });
          sendJson(res, 200, { payload: merged, updatedAt });
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON payload' });
        }
      });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  };
}

function localSyncPlugin(): Plugin {
  const middleware = createLocalSyncMiddleware();
  return {
    name: 'linis-local-sync',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

const pkgJson = JSON.parse(
  readFileSync(resolve(__dirname, 'package.json'), 'utf8')
) as { version?: string };
const pkgVersion = (pkgJson.version || '0.1.0').trim();
const minNativeVersion = '0.1.0';
const webVersion = `${pkgVersion}-${computeWebSourceHash().slice(0, 10)}`;

export default defineConfig({
  resolve: {
    alias: {
      '@jeffs/core': resolve(__dirname, 'src/shared/core/index.ts'),
      '@jeffs/ui': resolve(__dirname, 'src/shared/ui/index.ts'),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    localSyncPlugin(),
    {
      name: 'jeffs-ota-meta',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'ota-meta.json',
          source: JSON.stringify({ version: webVersion, minNativeVersion }, null, 2),
        });
      },
    },
  ],
  define: {
    __LINIS_WEB_VERSION__: JSON.stringify(webVersion),
    __LINIS_MIN_NATIVE_VERSION__: JSON.stringify(minNativeVersion),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
