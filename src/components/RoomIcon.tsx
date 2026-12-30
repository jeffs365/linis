import {
  Bath,
  BedDouble,
  Briefcase,
  Home,
  Shirt,
  Sofa,
  Trees,
  UtensilsCrossed,
} from 'lucide-react';
import { cn } from '@jeffs/ui';
import type { Member, RoomIconId } from '../types';

export function RoomIconTile({
  icon,
  tone = 'accent',
  size = 'md',
}: {
  icon: RoomIconId;
  tone?: 'accent' | 'warning';
  size?: 'sm' | 'md';
}) {
  const Icon =
    icon === 'kitchen'
      ? UtensilsCrossed
      : icon === 'living'
        ? Sofa
        : icon === 'bath'
          ? Bath
          : icon === 'bedroom'
            ? BedDouble
            : icon === 'laundry'
              ? Shirt
              : icon === 'office'
                ? Briefcase
                : icon === 'outdoor'
                  ? Trees
                  : Home;

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl',
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
        tone === 'warning'
          ? 'bg-[var(--linis-amber-soft)] text-[var(--linis-amber)]'
          : 'bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
      )}
    >
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
    </div>
  );
}

export function MemberAvatar({
  member,
  size = 'md',
  className,
}: {
  member: Pick<Member, 'name' | 'color'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = member.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const dims =
    size === 'xs'
      ? 'h-5 w-5 text-[0.625rem]'
      : size === 'sm'
        ? 'h-7 w-7 text-[0.6875rem]'
        : size === 'lg'
          ? 'h-12 w-12 text-base'
          : 'h-9 w-9 text-xs';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-xs select-none',
        dims,
        className
      )}
      style={{ backgroundColor: member.color || '#0F8A78' }}
    >
      {initials || '?'}
    </span>
  );
}
