import { cn } from '@jeffs/ui';

interface LinisLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

/**
 * Linis brand mark using the rounded WebP app icon generated from the master icon.png,
 * paired with bold lowercase "linis" display wordmark.
 */
export function LinisLogo({
  className,
  size = 'md',
  showWordmark = true,
}: LinisLogoProps) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-12 w-12' : 'h-8 w-8';
  const textSize =
    size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-4xl' : 'text-[1.4375rem]';

  return (
    <span className={cn('inline-flex items-center gap-2 select-none', className)}>
      <img
        src="/linis-icon.webp"
        alt=""
        aria-hidden="true"
        className={cn(iconSize, 'shrink-0 rounded-[22%] object-cover shadow-xs')}
      />
      {showWordmark && (
        <span
          className={cn(
            'font-display font-extrabold tracking-tight leading-none text-[#152C26] dark:text-[#ECF4F1]',
            textSize
          )}
        >
          linis
        </span>
      )}
    </span>
  );
}
