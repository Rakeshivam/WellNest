import Image from 'next/image';
import { cn } from '@/lib/cn';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  lowercase?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Shared Wellnest emblem + wordmark using the downloaded Figma SVG paths.
 */
export function BrandLogo({
  variant = 'light',
  lowercase = false,
  size = 'md',
  className,
}: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : 'h-[34px] w-[34px]';
  const textSize = size === 'sm' ? 'text-[24px]' : 'text-[26px]';

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {variant === 'dark' ? (
        <span className="relative inline-block h-[30px] w-[30px] shrink-0">
          <Image src="/brand/mark-shield.svg" alt="" fill className="object-contain" />
          <Image
            src="/brand/mark-nest.svg"
            alt=""
            width={16}
            height={12}
            className="absolute left-[7px] top-[12px]"
          />
          <Image
            src="/brand/mark-dot.svg"
            alt=""
            width={4}
            height={4}
            className="absolute left-[13px] top-[8px]"
          />
        </span>
      ) : (
        <span className={cn('relative inline-block shrink-0', iconSize)}>
          <Image src="/brand/protective-nest.svg" alt="" fill className="object-contain" />
          <Image
            src="/brand/leaf-cross.svg"
            alt=""
            width={12}
            height={16}
            className="absolute left-[11px] top-[5px]"
          />
        </span>
      )}
      <span
        className={cn(
          'font-heading font-bold tracking-tight',
          textSize,
          variant === 'dark' ? 'text-white' : 'text-[#0F4C5C]',
        )}
      >
        {lowercase ? 'wellnest' : 'Wellnest'}
      </span>
    </span>
  );
}
