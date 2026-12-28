import type { Status } from './types';
import { STATUS_ORDER } from './types';

/** Which drawer of My books is open. Remembered until the browser tab closes. */
export type Shelf = Status | 'all';
export const SHELVES: Shelf[] = ['all', ...STATUS_ORDER];
const KEY = 'srt-shelf';

export function isShelf(s: string | null | undefined): s is Shelf {
  return !!s && (SHELVES as string[]).includes(s);
}

export function loadShelf(): Shelf {
  try {
    const s = sessionStorage.getItem(KEY);
    if (isShelf(s)) return s;
  } catch { /* storage unavailable */ }
  return 'all';
}

export function saveShelf(s: Shelf): void {
  try { sessionStorage.setItem(KEY, s); } catch { /* ignore */ }
}
