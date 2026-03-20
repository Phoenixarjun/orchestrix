import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges Tailwind CSS classes safely.
 * Resolves conflicts (e.g. bg-red-500 + bg-blue-500 → bg-blue-500).
 * Required by all components in this project.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
