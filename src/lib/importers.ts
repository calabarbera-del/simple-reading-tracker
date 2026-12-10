import { parseCsvObjects } from './csv';
import { cleanIsbn, toIsbn13, isbn13to10 } from './isbn';
import { normalizeDate } from './dates';
import type { Book, NewBook, ReadRecord, Status } from './types';
import { db, makeBook } from './db';

export type SourceKind = 'goodreads' | 'storygraph' | 'ours' | 'spreadsheet' | 'backup';

export const SOURCE_LABEL: Record<SourceKind, string> = {
  goodreads: 'Goodreads',
  storygraph: 'The StoryGraph',
  ours: 'a copy saved from this app',
  spreadsheet: 'a spreadsheet',
  backup: 'a copy saved from this app',
};

export interface ParsedImport {
  source: SourceKind;
  books: NewBook[];
  /** Rows we could not use (no title), with their row number for the report. */
  skippedRows: number[];
}

export class ImportError extends Error {}

/** Case-insensitive header lookup. */
function getter(row: Record<string, string>) {
  const lower: Record<string, string> = {};
  for (const k of Object.keys(row)) lower[k.toLowerCase().trim()] = row[k];
  return (...names: string[]): string => {
    for (const n of names) {
      const v = lower[n.toLowerCase()];
      if (v !== undefined && v.trim() !== '') return v.trim();
    }
    return '';
  };
}

/** Turn review HTML from Goodreads into plain text with line breaks. */
export function plainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function num(s: string): number | undefined {
  const n = Number(String(s).replace(/,/g, ''));
  return Number.isFinite(n) && s.trim() !== '' ? n : undefined;
}

function rating(s: string): number | undefined {
  const n = num(s);
  if (!n || n <= 0) return undefined; // 0 means "no rating"
  return Math.min(5, Math.max(1, Math.round(n))); // whole stars only
}

function joinNotes(...parts: string[]): string | undefined {
  const t = parts.map((p) => p.trim()).filter(Boolean).join('\n\n');
  return t || undefined;
}

function isbns(...raw: string[]): { isbn13?: string; isbn10?: string } {
  for (const r of raw) {
    const i13 = toIsbn13(r);
    if (i13) {
      const c = cleanIsbn(r);
      return { isbn13: i13, isbn10: c.length === 10 ? c : isbn13to10(i13) ?? undefined };
    }
  }
  return {};
}

export function statusFromWords(s: string): Status {
  const v = s.toLowerCase().replace(/[\s_]+/g, '-');
  if (['read', 'finished', 'done', 'completed'].includes(v)) return 'finished';
  if (['currently-reading', 'reading', 'reading-now', 'in-progress', 'started'].includes(v)) return 'reading';
  if (['to-read', 'want-to-read', 'tbr', 'want', 'wishlist', ''].includes(v)) return 'want';
  return 'setaside'; // did-not-finish, dnf, abandoned, paused, custom exclusive shelves
}

/** One dated record for the most recent read, plus "read N times before". */
function readsFor(status: Status, finished: string | undefined, readCount: number | undefined): {
  reads: ReadRecord[];
  earlierReadCount?: number;
} {
  const count = readCount ?? (status === 'finished' ? 1 : 0);
  if (status === 'reading') {
    return { reads: [{}], earlierReadCount: count > 0 ? count : undefined };
  }
  if (finished) {
    return { reads: [{ finished }], earlierReadCount: count > 1 ? count - 1 : undefined };
  }
  // Finished but no date: never invent one from "Date Added".
  return { reads: [], earlierReadCount: count > 0 ? count : undefined };
}

function fromGoodreads(rows: Record<string, string>[], ours: boolean): ParsedImport {
  const books: NewBook[] = [];
  const skippedRows: number[] = [];
  rows.forEach((row, i) => {
    const g = getter(row);
    const title = g('Title');
    if (!title) { skippedRows.push(i + 2); return; }
    const exclusive = g('Exclusive Shelf');
    const status = ours ? statusFromWords(g('ChapterCat Status', 'Simple Reading Tracker Status') || exclusive) : statusFromWords(exclusive);
    const ignore = new Set(['read', 'to-read', 'currently-reading', exclusive.toLowerCase()]);
    const collections = g('Bookshelves')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !ignore.has(s.toLowerCase()));
    const finished = normalizeDate(g('Date Read'));
    const { reads, earlierReadCount } = readsFor(status, finished, num(g('Read Count')));
    const owned = (num(g('Owned Copies')) ?? 0) > 0;
    const id = g('ChapterCat Id', 'Simple Reading Tracker Id') || g('Book Id');
    books.push({
      title,
      author: g('Author', 'Author l-f'),
      otherAuthors: g('Additional Authors') || undefined,
      ...isbns(g('ISBN13'), g('ISBN')),
      publisher: g('Publisher') || undefined,
      year: num(g('Original Publication Year')) ?? num(g('Year Published')),
      pages: num(g('Number of Pages')),
      format: g('Binding') || undefined,
      status,
      rating: rating(g('My Rating')),
      notes: joinNotes(plainText(g('My Review')), g('Private Notes')),
      collections,
      owned: owned || undefined,
      dateAdded: normalizeDate(g('Date Added')),
      reads,
      earlierReadCount,
      sourceKey: id ? (ours ? `ours:${id}` : `goodreads:${id}`) : undefined,
    });
  });
  return { source: ours ? 'ours' : 'goodreads', books, skippedRows };
}

function fromStoryGraph(rows: Record<string, string>[]): ParsedImport {
  const books: NewBook[] = [];
  const skippedRows: number[] = [];
  rows.forEach((row, i) => {
    const g = getter(row);
    const title = g('Title');
    if (!title) { skippedRows.push(i + 2); return; }
    const status = statusFromWords(g('Read Status'));
    const finished = normalizeDate(g('Last Date Read'));
    const { reads, earlierReadCount } = readsFor(status, finished, num(g('Read Count')));
    const ids = isbns(g('ISBN/UID'));
    const author = g('Authors');
    books.push({
      title,
      author,
      otherAuthors: g('Contributors') || undefined,
      ...ids,
      format: g('Format') || undefined,
      status,
      rating: rating(g('Star Rating')),
      notes: joinNotes(plainText(g('Review'))),
      collections: g('Tags').split(',').map((s) => s.trim()).filter(Boolean),
      owned: /^(yes|true)$/i.test(g('Owned?', 'Owned')) || undefined,
      dateAdded: normalizeDate(g('Date Added')),
      reads,
      earlierReadCount,
      sourceKey: `storygraph:${ids.isbn13 ?? (g('ISBN/UID') || `${title}|${author}`.toLowerCase())}`,
    });
  });
  return { source: 'storygraph', books, skippedRows };
}

function fromSpreadsheet(rows: Record<string, string>[]): ParsedImport {
  const books: NewBook[] = [];
  const skippedRows: number[] = [];
  rows.forEach((row, i) => {
    const g = getter(row);
    const title = g('Title', 'Book Title', 'Book', 'Name');
    if (!title) { skippedRows.push(i + 2); return; }
    const status = statusFromWords(g('Status', 'Shelf', 'Read Status', 'Exclusive Shelf'));
    const finished = normalizeDate(g('Date Read', 'Date Finished', 'Finished'));
    const { reads, earlierReadCount } = readsFor(status, finished, num(g('Read Count')));
    const author = g('Author', 'Authors', 'Writer', 'By');
    const ids = isbns(g('ISBN13'), g('ISBN'), g('ISBN-13'), g('ISBN-10'), g('EAN'));
    books.push({
      title,
      author,
      ...ids,
      publisher: g('Publisher') || undefined,
      year: num(g('Year', 'Year Published', 'Published')),
      pages: num(g('Pages', 'Number of Pages', 'Page Count')),
      format: g('Format', 'Binding') || undefined,
      status,
      rating: rating(g('Rating', 'My Rating', 'Stars')),
      notes: joinNotes(g('Notes', 'Review', 'Comments')),
      collections: g('Collections', 'Tags', 'Bookshelves').split(',').map((s) => s.trim()).filter(Boolean),
      dateAdded: normalizeDate(g('Date Added', 'Added')),
      reads,
      earlierReadCount,
      sourceKey: `sheet:${ids.isbn13 ?? `${title}|${author}`.toLowerCase()}`,
    });
  });
  return { source: 'spreadsheet', books, skippedRows };
}

function fromBackup(text: string): ParsedImport {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new ImportError('This file could not be read. It may be damaged.'); }
  const list = (data as { books?: unknown })?.books;
  if (!Array.isArray(list)) throw new ImportError('This file is not a copy saved from ChapterCat.');
  const books: NewBook[] = [];
  const skippedRows: number[] = [];
  list.forEach((b: Partial<Book>, i) => {
    if (!b || typeof b.title !== 'string' || !b.title) { skippedRows.push(i + 1); return; }
    const { id, updatedAt: _u, ...rest } = b as Book;
    books.push({
      ...rest,
      status: (['want', 'reading', 'finished', 'setaside'] as Status[]).includes(rest.status) ? rest.status : 'want',
      author: rest.author ?? '',
      collections: Array.isArray(rest.collections) ? rest.collections : [],
      reads: Array.isArray(rest.reads) ? rest.reads : [],
      sourceKey: rest.sourceKey ?? (id ? `ours:${id}` : undefined),
    });
  });
  return { source: 'backup', books, skippedRows };
}

/** Recognise the file by its column headers; no column matching needed for known formats. */
export function parseImportFile(text: string, fileName = ''): ParsedImport {
  const trimmed = text.replace(/^﻿/, '').trimStart();
  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{')) return fromBackup(trimmed);
  const { headers, rows } = parseCsvObjects(text);
  const h = new Set(headers.map((x) => x.toLowerCase()));
  if (headers.length === 0) throw new ImportError('This file is empty.');
  // Copies saved before the rename used the old column name.
  if (h.has('chaptercat id') || h.has('simple reading tracker id')) return fromGoodreads(rows, true);
  if (h.has('exclusive shelf') && h.has('title')) return fromGoodreads(rows, false);
  if (h.has('read status') && (h.has('isbn/uid') || h.has('star rating'))) return fromStoryGraph(rows);
  if (['title', 'book title', 'book', 'name'].some((k) => h.has(k))) return fromSpreadsheet(rows);
  throw new ImportError(
    'We couldn’t find a "Title" column in this file. If it came from Goodreads or The StoryGraph, please use their "Export" button and choose that file.',
  );
}

export interface ImportSummary {
  total: number;
  byStatus: Record<Status, number>;
  notes: number;
  rated: number;
  noIsbn: number;
}

export function summarize(p: ParsedImport): ImportSummary {
  const byStatus: Record<Status, number> = { want: 0, reading: 0, finished: 0, setaside: 0 };
  let notes = 0, rated = 0, noIsbn = 0;
  for (const b of p.books) {
    byStatus[b.status]++;
    if (b.notes) notes++;
    if (b.rating) rated++;
    if (!b.isbn13) noIsbn++;
  }
  return { total: p.books.length, byStatus, notes, rated, noIsbn };
}

export interface ImportResult {
  added: Book[];
  alreadyHad: number;
}

/**
 * Adds the books. Importing the same file twice adds nothing, and a book
 * already in the library is never overwritten, so edits made in the app
 * are kept.
 */
export async function runImport(p: ParsedImport, onProgress?: (done: number, total: number) => void): Promise<ImportResult> {
  const existing = await db.books.toArray();
  const keys = new Set(existing.map((b) => b.sourceKey).filter(Boolean) as string[]);
  // A restored copy points back at the original book by its id.
  for (const b of existing) keys.add(`ours:${b.id}`);
  const isbnsHave = new Set(existing.map((b) => b.isbn13).filter(Boolean) as string[]);
  const added: Book[] = [];
  let alreadyHad = 0;
  const batch: Book[] = [];
  for (let i = 0; i < p.books.length; i++) {
    const nb = p.books[i];
    if ((nb.sourceKey && keys.has(nb.sourceKey)) || (nb.isbn13 && isbnsHave.has(nb.isbn13))) {
      alreadyHad++;
    } else {
      const book = makeBook(nb);
      batch.push(book);
      added.push(book);
      if (nb.sourceKey) keys.add(nb.sourceKey);
      if (nb.isbn13) isbnsHave.add(nb.isbn13);
    }
    if (batch.length >= 200 || i === p.books.length - 1) {
      if (batch.length) await db.books.bulkAdd(batch.splice(0));
      onProgress?.(i + 1, p.books.length);
    }
  }
  return { added, alreadyHad };
}
