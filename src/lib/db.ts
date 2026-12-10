import Dexie, { type Table } from 'dexie';
import type { Book, NewBook } from './types';
import { today } from './dates';

// Everything lives in this browser's own database (IndexedDB).
// Nothing is sent to a server we run, because there isn't one.

export interface Setting {
  key: string;
  value: unknown;
}

class ReadingDb extends Dexie {
  books!: Table<Book, string>;
  settings!: Table<Setting, string>;
  constructor() {
    // The database keeps its original name so books saved before the
    // rename to ChapterCat are still here.
    super('simple-reading-tracker');
    this.version(1).stores({
      books: 'id, status, isbn13, sourceKey, updatedAt, title',
      settings: 'key',
    });
  }
}

export const db = new ReadingDb();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function makeBook(b: NewBook): Book {
  return {
    ...b,
    id: newId(),
    collections: b.collections ?? [],
    reads: b.reads ?? (b.status === 'reading' ? [{ started: today() }] : []),
    dateAdded: b.dateAdded ?? today(),
    updatedAt: Date.now(),
  };
}

export async function addBook(b: NewBook): Promise<Book> {
  const book = makeBook(b);
  await db.books.add(book);
  return book;
}

export async function updateBook(id: string, changes: Partial<Book>): Promise<void> {
  await db.books.update(id, { ...changes, updatedAt: Date.now() });
}

export async function putBook(book: Book): Promise<void> {
  await db.books.put({ ...book, updatedAt: Date.now() });
}

export async function removeBook(id: string): Promise<Book | undefined> {
  const b = await db.books.get(id);
  await db.books.delete(id);
  return b;
}

export async function findByIsbn(isbn13: string): Promise<Book[]> {
  return db.books.where('isbn13').equals(isbn13).toArray();
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const s = await db.settings.get(key);
    return (s?.value as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

/** Ask the browser not to clear our data when space runs low. */
export async function askForLastingStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {
    /* not supported; data is still saved */
  }
}
