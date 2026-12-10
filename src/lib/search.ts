import type { Book } from './types';

/** Lowercase, drop accents and punctuation, so "Bronte" finds "Brontë". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Every word typed must appear somewhere in the title, author, ISBN or collections. */
export function matches(b: Book, query: string): boolean {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = fold([b.title, b.author, b.otherAuthors, b.isbn13, b.isbn10, ...b.collections].filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
}
