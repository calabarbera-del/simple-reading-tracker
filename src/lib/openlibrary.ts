// Book details and covers come from Open Library (openlibrary.org), a free,
// non-profit catalog run by the Internet Archive. Only the ISBN or the
// words typed into search are sent; nothing about the reader.

import type { NewBook } from './types';
import { isbn13to10, toIsbn13 } from './isbn';
import { db } from './db';

const OL = 'https://openlibrary.org';

export interface FoundBook {
  title: string;
  author: string;
  isbn13?: string;
  isbn10?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  format?: string;
  coverUrl?: string;
  openLibraryKey?: string;
}

export class LookupError extends Error {}

export const coverById = (id: number | string, size: 'S' | 'M' | 'L' = 'M') =>
  `https://covers.openlibrary.org/b/id/${id}-${size}.jpg`;

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new LookupError('We couldn’t reach the book catalog. Please check your internet connection.');
  }
  if (!res.ok) throw new LookupError('The book catalog is busy right now. Please try again in a minute.');
  return res.json();
}

interface OlData {
  title?: string;
  subtitle?: string;
  authors?: { name: string }[];
  publishers?: { name: string }[];
  publish_date?: string;
  number_of_pages?: number;
  cover?: { small?: string; medium?: string; large?: string };
  key?: string;
  identifiers?: { isbn_13?: string[]; isbn_10?: string[] };
  physical_format?: string;
}

function yearOf(s?: string): number | undefined {
  const m = s?.match(/\d{4}/);
  return m ? Number(m[0]) : undefined;
}

function fromData(d: OlData, isbn13?: string): FoundBook {
  const i13 = isbn13 ?? toIsbn13(d.identifiers?.isbn_13?.[0] ?? d.identifiers?.isbn_10?.[0] ?? '') ?? undefined;
  return {
    title: d.title ?? 'Untitled',
    author: (d.authors ?? []).map((a) => a.name).join(', '),
    isbn13: i13,
    isbn10: i13 ? isbn13to10(i13) ?? undefined : undefined,
    publisher: d.publishers?.[0]?.name,
    year: yearOf(d.publish_date),
    pages: d.number_of_pages,
    format: d.physical_format,
    coverUrl: d.cover?.medium ?? d.cover?.large,
    openLibraryKey: d.key,
  };
}

/** Look up one book by ISBN. Returns null when the catalog has no record. */
export async function lookupIsbn(isbn: string, signal?: AbortSignal): Promise<FoundBook | null> {
  const i13 = toIsbn13(isbn);
  if (!i13) return null;
  const cacheKey = `isbn:${i13}`;
  const cached = await db.settings.get(cacheKey).catch(() => undefined);
  if (cached) return cached.value as FoundBook | null;
  const keys = [i13, isbn13to10(i13)].filter(Boolean).map((k) => `ISBN:${k}`);
  const data = (await getJson(`${OL}/api/books?bibkeys=${keys.join(',')}&format=json&jscmd=data`, signal)) as Record<string, OlData>;
  const hit = keys.map((k) => data[k]).find(Boolean);
  const found = hit ? fromData(hit, i13) : null;
  if (found) await db.settings.put({ key: cacheKey, value: found }).catch(() => undefined);
  return found;
}

interface SearchDoc {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  publisher?: string[];
}

/** Search by title and/or author. Open Library's search tolerates partial words. */
export async function searchBooks(q: string, signal?: AbortSignal): Promise<FoundBook[]> {
  const query = q.trim();
  if (!query) return [];
  const fields = 'key,title,author_name,first_publish_year,isbn,cover_i,number_of_pages_median,publisher';
  const data = (await getJson(
    `${OL}/search.json?q=${encodeURIComponent(query)}&fields=${fields}&limit=20`,
    signal,
  )) as { docs?: SearchDoc[] };
  return (data.docs ?? []).map((d) => {
    const i13 = d.isbn?.map((x) => toIsbn13(x)).find(Boolean) ?? undefined;
    return {
      title: d.title,
      author: (d.author_name ?? []).slice(0, 3).join(', '),
      isbn13: i13,
      isbn10: i13 ? isbn13to10(i13) ?? undefined : undefined,
      year: d.first_publish_year,
      pages: d.number_of_pages_median,
      publisher: d.publisher?.[0],
      coverUrl: d.cover_i ? coverById(d.cover_i) : undefined,
      openLibraryKey: d.key,
    };
  });
}

export function foundToNewBook(f: FoundBook, status: NewBook['status']): NewBook {
  return { ...f, status, collections: [] };
}

/**
 * After an import, fill in covers and page counts in the background,
 * 50 books per request and one request every 1.5 seconds, so we stay
 * well inside Open Library's limits. Never overwrites what's there.
 */
export async function fillInDetails(onProgress?: (done: number, total: number) => void, signal?: AbortSignal): Promise<void> {
  const todo = (await db.books.toArray()).filter((b) => b.isbn13 && (!b.coverUrl || !b.pages));
  const asked = new Set(((await db.settings.get('askedCatalog'))?.value as string[] | undefined) ?? []);
  const pending = todo.filter((b) => !asked.has(b.isbn13!));
  for (let i = 0; i < pending.length; i += 50) {
    if (signal?.aborted) return;
    const chunk = pending.slice(i, i + 50);
    const keys = chunk.map((b) => `ISBN:${b.isbn13}`).join(',');
    let data: Record<string, OlData> = {};
    try {
      data = (await getJson(`${OL}/api/books?bibkeys=${keys}&format=json&jscmd=data`, signal)) as Record<string, OlData>;
    } catch {
      return; // offline or busy: try again next time the app opens
    }
    for (const b of chunk) {
      asked.add(b.isbn13!);
      const d = data[`ISBN:${b.isbn13}`];
      if (!d) continue;
      const f = fromData(d, b.isbn13);
      const fresh = await db.books.get(b.id);
      if (!fresh) continue;
      const changes: { coverUrl?: string; pages?: number } = {};
      if (!fresh.coverUrl && f.coverUrl) changes.coverUrl = f.coverUrl;
      if (!fresh.pages && f.pages) changes.pages = f.pages;
      if (Object.keys(changes).length) await db.books.update(b.id, changes);
    }
    await db.settings.put({ key: 'askedCatalog', value: [...asked] });
    onProgress?.(Math.min(i + 50, pending.length), pending.length);
    await new Promise((r) => setTimeout(r, 1500));
  }
}
