import React from 'react';
import { X } from 'lucide-react';
import { cn, ModalDialog } from '@jeffs/ui';

export function Sheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  className,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  if (!open) return null;

  return (
    <ModalDialog title={title} onClose={onClose} fallbackFocus='[aria-current="page"]'>
      <div
        className={cn(
          'flex max-h-[88dvh] w-full max-w-[460px] flex-col rounded-t-[28px] border-t border-x border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] shadow-[0_-18px_50px_rgba(15,42,36,0.22)] linis-sheet-up',
          className
        )}
      >
        <div className="shrink-0 px-4 pt-2.5 pb-3 border-b border-[var(--jeffs-border)]">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--jeffs-border)]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-[var(--jeffs-text)] leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-[var(--jeffs-text-muted)]">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              data-initial-focus
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)] cursor-pointer hover:text-[var(--jeffs-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-4">
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 pt-3 pb-safe">
            {footer}
          </div>
        ) : (
          <div className="pb-safe" />
        )}
      </div>
    </ModalDialog>
  );
}
