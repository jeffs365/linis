import { useLayoutEffect, useRef, type ReactNode } from 'react';

const openDialogs: HTMLDialogElement[] = [];

export function dismissTopDialog(): boolean {
  const dialog = openDialogs.at(-1);
  if (!dialog) return false;
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  return true;
}

export function ModalDialog({ title, onClose, children, centerOnDesktop = false, fallbackFocus }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  centerOnDesktop?: boolean;
  fallbackFocus?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    openDialogs.push(dialog);
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true });

    return () => {
      const position = openDialogs.indexOf(dialog);
      if (position >= 0) openDialogs.splice(position, 1);
      dialog.close();
      requestAnimationFrame(() => {
        const top = openDialogs.at(-1);
        if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected && (!top || top.contains(opener))) {
          opener.focus({ preventScroll: true });
        } else if (!top && fallbackFocus) {
          document.querySelector<HTMLElement>(fallbackFocus)?.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      aria-modal="true"
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent text-inherit backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
      onCancel={(event) => {
        event.preventDefault();
        if (openDialogs.at(-1) === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || openDialogs.at(-1) !== event.currentTarget) return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, iframe, [tabindex]'
        )].filter((item) => item.closest('dialog') === event.currentTarget && item.tabIndex >= 0 && !item.matches(':disabled') && item.getClientRects().length);
        const first = items.at(0);
        const last = items.at(-1);
        const active = document.activeElement;
        if (active === (event.shiftKey ? first : last) || !items.includes(active as HTMLElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
    >
      <div className={`flex h-full items-end justify-center ${centerOnDesktop ? 'md:items-center md:p-4' : ''}`} onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        {children}
      </div>
    </dialog>
  );
}
