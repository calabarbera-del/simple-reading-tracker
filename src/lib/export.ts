import { toCsv } from './csv';
import type { Book } from './types';
import { lastFinished, timesRead } from './progress';

const GOODREADS_STATUS: Record<Book['status'], string> = {
  want: 'to-read',
  reading: 'currently-reading',
  finished: 'read',
  setaside: 'set-aside',
};

const slash = (d?: string) => (d ? d.replace(/-/g, '/') : '');

/**
 * Goodreads-compatible CSV, so the list can be taken to almost any other
 * book app. The extra columns at the end let this app restore it exactly.
 */
export function booksToCsv(books: Book[]): string {
  const headers = [
    'Book Id', 'Title', 'Author', 'Author l-f', 'Additional Authors', 'ISBN', 'ISBN13', 'My Rating',
    'Average Rating', 'Publisher', 'Binding', 'Number of Pages', 'Year Published', 'Original Publication Year',
    'Date Read', 'Date Added', 'Bookshelves', 'Bookshelves with positions', 'Exclusive Shelf', 'My Review',
    'Spoiler', 'Private Notes', 'Read Count', 'Owned Copies',
    'Simple Reading Tracker Id', 'Simple Reading Tracker Status', 'Current Page', 'Percent Read',
  ];
  const rows = books.map((b) => {
    const shelf = GOODREADS_STATUS[b.status];
    const shelves = [shelf, ...b.collections].join(', ');
    return [
      '', b.title, b.author, '', b.otherAuthors ?? '',
      b.isbn10 ? `="${b.isbn10}"` : '', b.isbn13 ? `="${b.isbn13}"` : '',
      b.rating ?? 0, '', b.publisher ?? '', b.format ?? '', b.pages ?? '', b.year ?? '', b.year ?? '',
      slash(lastFinished(b)), slash(b.dateAdded), shelves, '', shelf, '',
      '', b.notes ?? '', timesRead(b), b.owned ? 1 : 0,
      b.id, b.status, b.currentPage ?? '', b.percent ?? '',
    ];
  });
  return toCsv(headers, rows);
}

/** Everything, exactly as stored. */
export function booksToJson(books: Book[]): string {
  return JSON.stringify(
    { app: 'Simple Reading Tracker', version: 1, savedAt: new Date().toISOString(), books },
    null,
    2,
  );
}

export function downloadText(fileName: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
