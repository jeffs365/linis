import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ModalDialog } from './ModalDialog';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  fullWidth?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'cta-gradient text-white active:scale-[0.99]',
  secondary:
    'bg-[var(--jeffs-accent-soft)] text-[var(--jeffs-accent)] hover:opacity-90',
  outline:
    'bg-[var(--jeffs-surface)] text-[var(--jeffs-text)] border border-[var(--jeffs-border)] shadow-xs hover:bg-[var(--jeffs-bg)]',
  ghost:
    'bg-transparent text-[var(--jeffs-text-muted)] hover:bg-[var(--jeffs-accent-soft)]/60 hover:text-[var(--jeffs-accent)]',
  danger: 'bg-[#C23B31] text-white shadow-sm hover:opacity-95',
  soft: 'bg-[var(--jeffs-danger-soft)] text-[var(--jeffs-danger)] hover:opacity-90',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'min-h-11 px-4 text-[15px] rounded-xl gap-2',
  lg: 'min-h-12 px-5 text-[15px] rounded-2xl gap-2',
  icon: 'h-10 w-10 rounded-full p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      type = 'button',
      children,
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 select-none cursor-pointer',
        'active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
);
Button.displayName = 'Button';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const hasCustomSurface = Boolean(
    className && /\b(bg-|hero-surface|tile-surface)/.test(className)
  );
  return (
    <div
      className={cn(
        hasCustomSurface
          ? 'rounded-2xl border border-[var(--jeffs-border)] p-4'
          : 'rounded-2xl tile-surface border border-[var(--jeffs-border)] p-4',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'warning' | 'danger' | 'gold';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)]',
    accent: 'bg-[var(--jeffs-accent-soft)] text-[var(--jeffs-accent)]',
    warning: 'bg-[var(--jeffs-warning-soft)] text-[var(--jeffs-warning)]',
    danger: 'bg-[var(--jeffs-danger-soft)] text-[var(--jeffs-danger)]',
    gold: 'gold-pill',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed',
        checked ? 'bg-[var(--jeffs-accent)]' : 'bg-[#D4D2C9] dark:bg-[#2B3F39]'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-6' : 'translate-x-1'
        )}
      />
    </button>
  );
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: 'sm' | 'md';
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, size = 'md', children, ...props }, ref) => (
    <div className="relative w-full">
      <select
        ref={ref}
        className={cn(
          'w-full appearance-none rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] font-medium text-[var(--jeffs-text)] leading-normal transition cursor-pointer',
          'focus:outline-none focus:ring-2 focus:ring-[var(--jeffs-accent)]/30 focus:border-[var(--jeffs-accent)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          size === 'md' ? 'h-11 pl-3 pr-9 text-sm' : 'h-10 pl-3 pr-8 text-sm',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jeffs-text-muted)]"
      >
        <path
          d="M5 7.5L10 12.5L15 7.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
);
Select.displayName = 'Select';

export interface PickerOption {
  value: string;
  label: string;
  description?: string;
}

export interface PickerFieldProps {
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  title: string;
  size?: 'sm' | 'md';
  variant?: 'default' | 'minimal';
  className?: string;
  columns?: 1 | 2 | 3;
  placeholder?: string;
}

export function PickerField({
  value,
  options,
  onChange,
  title,
  size = 'md',
  variant = 'default',
  className,
  columns = 1,
  placeholder = 'Select…',
}: PickerFieldProps) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((opt) => opt.value === value);

  const gridClass =
    columns === 3
      ? 'grid grid-cols-3 gap-2'
      : columns === 2
        ? 'grid grid-cols-2 gap-2'
        : 'flex flex-col gap-1.5';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === 'minimal'
            ? 'flex w-full items-center gap-1 rounded-lg py-0.5 text-left text-[15.5px] font-bold text-[var(--jeffs-text)] tabular-nums transition cursor-pointer hover:text-[var(--jeffs-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--jeffs-accent)]/30'
            : cn(
                'flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3 text-left text-sm font-medium text-[var(--jeffs-text)] tabular-nums transition cursor-pointer',
                'hover:border-[var(--jeffs-accent)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--jeffs-accent)]/30',
                size === 'md' ? 'min-h-11' : 'min-h-10'
              ),
          className
        )}
      >
        <span className={cn('min-w-0 truncate', !selected && 'text-[var(--jeffs-text-subtle)]')}>
          {selected?.label ?? placeholder}
        </span>
        {variant === 'default' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4 shrink-0 text-[var(--jeffs-text-muted)]"
          >
            <path
              d="M5 7.5L10 12.5L15 7.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>

      {open && (
        <ModalDialog title={title} onClose={() => setOpen(false)}>
          <div
            className="flex max-h-[82%] w-full max-w-[460px] flex-col rounded-t-[28px] border-t border-x border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 pt-2.5 pb-safe shadow-[0_-16px_48px_rgba(15,42,36,0.2)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-[var(--jeffs-border)]" />
            <div className="mb-3 flex shrink-0 items-center justify-between px-1">
              <h3 className="font-display text-base font-bold text-[var(--jeffs-text)]">
                {title}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)] cursor-pointer"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                  <path
                    d="M5 5L15 15M15 5L5 15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className={cn('overflow-y-auto pb-2', gridClass)}>
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer active:scale-[0.99]',
                      isSelected
                        ? 'border-[var(--jeffs-accent)]/40 bg-[var(--jeffs-accent-soft)] text-[var(--jeffs-accent)]'
                        : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text)] hover:border-[var(--jeffs-accent)]/30'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold tabular-nums">{opt.label}</p>
                      {opt.description && (
                        <p className="truncate text-xs text-[var(--jeffs-text-muted)]">
                          {opt.description}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        className="h-4 w-4 shrink-0"
                      >
                        <path
                          d="M4.5 10.5L8.2 14.2L15.5 6.8"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </ModalDialog>
      )}
    </>
  );
}

export interface DatePickerFieldProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  title?: string;
  size?: 'sm' | 'md';
  className?: string;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
}

const DATE_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseLocalDateKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

function formatDateKeyLabel(key: string): string | null {
  const d = parseLocalDateKey(key);
  if (!d) return null;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function DatePickerField({
  value,
  onChange,
  title = 'Choose Date',
  size = 'md',
  className,
  minDate,
  maxDate,
  placeholder = 'Select date',
}: DatePickerFieldProps) {
  const [open, setOpen] = React.useState(false);
  const today = React.useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, [open]);

  const todayKey = toLocalDateKey(today);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);
  const weekAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7);
  const weekAgoKey = toLocalDateKey(weekAgo);

  const selectedDate = parseLocalDateKey(value) ?? today;
  const [viewYear, setViewYear] = React.useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(selectedDate.getMonth());

  React.useEffect(() => {
    if (!open) return;
    const base = parseLocalDateKey(value) ?? today;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
  }, [open, value, today]);

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1));

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isDisabledKey = (key: string) => {
    if (minDate && key < minDate) return true;
    if (maxDate && key > maxDate) return true;
    return false;
  };

  const selectDateKey = (key: string) => {
    if (isDisabledKey(key)) return;
    onChange(key);
    setOpen(false);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const displayLabel = formatDateKeyLabel(value);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3 text-left text-sm font-medium text-[var(--jeffs-text)] tabular-nums transition cursor-pointer',
          'hover:border-[var(--jeffs-accent)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--jeffs-accent)]/30',
          size === 'md' ? 'min-h-11' : 'min-h-10',
          className
        )}
      >
        <span className={cn('min-w-0 truncate', !displayLabel && 'text-[var(--jeffs-text-subtle)]')}>
          {displayLabel ?? placeholder}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0 text-[var(--jeffs-text-muted)]"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open && (
        <ModalDialog title={title} onClose={() => setOpen(false)}>
          <div className="flex max-h-[86%] w-full max-w-[460px] flex-col rounded-t-[28px] border-t border-x border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 pt-2.5 pb-safe shadow-[0_-16px_48px_rgba(15,42,36,0.2)]">
            <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-[var(--jeffs-border)]" />
            <div className="mb-3 flex shrink-0 items-center justify-between px-1">
              <h3 className="font-display text-base font-bold text-[var(--jeffs-text)]">
                {title}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)] cursor-pointer"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                  <path
                    d="M5 5L15 15M15 5L5 15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className="overflow-y-auto pb-2 space-y-3.5">
              {/* Quick-select pills */}
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Today', key: todayKey },
                  { label: 'Yesterday', key: yesterdayKey },
                  { label: '7 days ago', key: weekAgoKey },
                ].map((q) => {
                  const active = value === q.key;
                  const disabled = isDisabledKey(q.key);
                  return (
                    <button
                      key={q.label}
                      type="button"
                      disabled={disabled}
                      onClick={() => selectDateKey(q.key)}
                      className={cn(
                        'min-h-9 rounded-full px-3.5 text-[13px] font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                        active
                          ? 'bg-[var(--jeffs-accent)] text-white dark:text-[#0E1A17]'
                          : 'border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)] hover:border-[var(--jeffs-accent)]/40'
                      )}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>

              {/* Month navigation */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text)] transition hover:border-[var(--jeffs-accent)]/40 cursor-pointer"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                    <path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <span className="font-display text-[15px] font-bold text-[var(--jeffs-text)]">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text)] transition hover:border-[var(--jeffs-accent)]/40 cursor-pointer"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                    <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              {/* Weekday headers */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {DATE_WEEKDAYS.map((wd) => (
                  <span key={wd} className="py-1 text-xs font-semibold text-[var(--jeffs-text-subtle)]">
                    {wd}
                  </span>
                ))}
              </div>

              {/* Calendar day grid */}
              <div className="grid grid-cols-7 gap-1">
                {cells.map((day, idx) => {
                  if (day === null) return <span key={`empty-${idx}`} />;
                  const key = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                  const isSelected = value === key;
                  const isToday = key === todayKey;
                  const disabled = isDisabledKey(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={disabled}
                      aria-label={formatDateKeyLabel(key) ?? key}
                      aria-pressed={isSelected}
                      onClick={() => selectDateKey(key)}
                      className={cn(
                        'flex min-h-10 items-center justify-center rounded-xl text-[14px] font-semibold tabular-nums transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-95',
                        isSelected
                          ? 'bg-[var(--jeffs-accent)] text-white dark:text-[#0E1A17] shadow-xs'
                          : isToday
                            ? 'border border-[var(--jeffs-accent)]/60 bg-[var(--jeffs-accent-soft)]/50 text-[var(--jeffs-accent)]'
                            : 'text-[var(--jeffs-text)] hover:bg-[var(--jeffs-surface-muted)]'
                      )}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ModalDialog>
      )}
    </>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center text-center py-10 px-6 gap-3.5">
      <div className="h-12 w-12 rounded-2xl bg-[var(--jeffs-accent-soft)] text-[var(--jeffs-accent)] flex items-center justify-center">
        {icon}
      </div>
      <div className="space-y-1">
        <h3 className="font-display font-bold text-base text-[var(--jeffs-text)]">
          {title}
        </h3>
        <p className="text-sm text-[var(--jeffs-text-muted)] max-w-xs leading-relaxed">
          {description}
        </p>
      </div>
      {action && <div className="pt-1 w-full max-w-[220px]">{action}</div>}
    </Card>
  );
}

export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-dvh w-full overflow-hidden bg-[var(--jeffs-backdrop)] md:py-5">
      <div className="mx-auto flex h-full w-full max-w-[460px] flex-col overflow-hidden bg-[var(--jeffs-bg)] md:rounded-[30px] md:border md:border-[var(--jeffs-border)] md:shadow-[0_20px_60px_rgba(21,44,38,0.12)]">
        {children}
      </div>
    </div>
  );
}

export interface BottomNavItem<T extends string> {
  id: T;
  label: string;
  icon: React.ReactNode;
}

export function BottomNav<T extends string>({
  items,
  active,
  onChange,
  centerAction,
  variant = 'floating',
}: {
  items: BottomNavItem<T>[];
  active: T;
  onChange: (id: T) => void;
  centerAction?: {
    icon: React.ReactNode;
    label: string;
    onClick: () => void;
  };
  variant?: 'floating' | 'docked';
}) {
  const splitIndex = centerAction ? Math.floor(items.length / 2) : items.length;
  const isDocked = variant === 'docked';

  const renderItem = (item: BottomNavItem<T>) => {
    const isActive = item.id === active;
    if (isDocked) {
      return (
        <button
          key={item.id}
          type="button"
          aria-current={isActive ? 'page' : undefined}
          onClick={() => onChange(item.id)}
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[50px] text-[11.5px] tracking-tight transition-colors cursor-pointer',
            isActive
              ? 'font-bold text-[var(--jeffs-accent)]'
              : 'font-medium text-[var(--jeffs-text-subtle)] hover:text-[var(--jeffs-text)]'
          )}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onChange(item.id)}
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 min-h-[48px] text-[11px] font-semibold transition-colors cursor-pointer',
          isActive
            ? 'bg-[#ECEEEB] text-[#0F2A24] dark:bg-[var(--jeffs-accent-soft)] dark:text-[var(--jeffs-accent)]'
            : 'text-[var(--jeffs-text-subtle)] hover:text-[var(--jeffs-text)]'
        )}
      >
        {item.icon}
        <span>{item.label}</span>
      </button>
    );
  };

  if (isDocked) {
    return (
      <div className="pointer-events-none fixed bottom-0 inset-x-0 z-40 flex justify-center md:pb-5">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto flex w-full max-w-[460px] items-center justify-between border-t border-[var(--jeffs-border)] bg-[var(--jeffs-surface)]/96 px-2 pt-1.5 pb-safe backdrop-blur-xl md:rounded-b-[30px]"
        >
          {items.slice(0, splitIndex).map(renderItem)}
          {centerAction && (
            <button
              type="button"
              onClick={centerAction.onClick}
              aria-label={centerAction.label}
              className="mx-1.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--jeffs-accent)] text-white dark:text-[#0E1A17] shadow-[0_4px_12px_rgba(15,107,94,0.3)] transition active:scale-95 cursor-pointer"
            >
              {centerAction.icon}
            </button>
          )}
          {items.slice(splitIndex).map(renderItem)}
        </nav>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed bottom-0 inset-x-0 z-40 flex justify-center bg-gradient-to-t from-[var(--jeffs-bg)] via-[var(--jeffs-bg)]/95 to-transparent px-4 pt-4 pb-3 safe-bottom">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex w-full max-w-[428px] items-center justify-between gap-1 rounded-full border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)]/92 p-1.5 shadow-[0_10px_30px_rgba(15,42,36,0.12)] backdrop-blur-xl"
      >
        {items.slice(0, splitIndex).map(renderItem)}
        {centerAction && (
          <button
            type="button"
            onClick={centerAction.onClick}
            aria-label={centerAction.label}
            className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full cta-gradient text-white shadow-[0_6px_16px_rgba(15,107,94,0.34)] transition active:scale-95 cursor-pointer"
          >
            {centerAction.icon}
          </button>
        )}
        {items.slice(splitIndex).map(renderItem)}
      </nav>
    </div>
  );
}
