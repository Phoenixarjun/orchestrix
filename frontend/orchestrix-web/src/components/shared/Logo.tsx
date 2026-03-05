import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

interface LogoProps {
  variant?: 'dark' | 'white';
  href?: string;
  className?: string;
  width?: number;
  height?: number;
}

/**
 * Orchestrix Logo — switches between LogoDark.png and LogoWhite.png.
 * Server Component. No 'use client' needed.
 */
export function Logo({
  variant = 'dark',
  href = '/',
  className,
  width = 160,
  height = 40,
}: LogoProps) {
  const src = variant === 'dark' ? '/LogoDark.png' : '/LogoWhite.png';

  const img = (
    <Image
      src={src}
      alt="Orchestrix"
      width={width}
      height={height}
      priority
      className={cn('object-contain', className)}
    />
  );

  if (!href) return img;

  return (
    <Link href={href} aria-label="Go to Orchestrix home">
      {img}
    </Link>
  );
}
