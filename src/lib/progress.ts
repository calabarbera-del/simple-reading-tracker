import type { Book, Status } from './types';
import { today } from './dates';

/** 0..1, or null when we can't tell. */
export function progressFraction(b: Book): number | null {
  if (b.percentMode) return b.percent != null ? Math.min(1, Math.max(0, b.percent / 100)) : null;
  if (b.pages && b.currentPage != null) return Math.min(1, Math.max(0, b.currentPage / b.pages));
  return null;
}

export function progressWords(b: Book): string {
  if (b.percentMode) return b.percent != null ? `${Math.round(b.percent)}% read` : 'Not started yet';
  if (b.currentPage == null || b.currentPage === 0) return b.pages ? `Not started yet · ${b.pages} pages` : 'Not started yet';
  return b.pages ? `Page ${b.currentPage} of ${b.pages}` : `Page ${b.currentPage}`;
}

/** Whether this update reaches the end of the book. */
export function reachesEnd(b: Book, value: number): boolean {
  if (b.percentMode) return value >= 100;
  return !!b.pages && value >= b.pages;
}

/**
 * Changes needed to move a book to a new status, keeping the dated read
 * records honest: starting adds a record, finishing closes the open one,
 * and starting again after finishing adds a new record (a reread).
 */
export function statusChanges(b: Book, status: Status, on = today()): Partial<Book> {
  const reads = b.reads.map((r) => ({ ...r }));
  const open = reads.length ? reads[reads.length - 1] : undefined;
  const changes: Partial<Book> = { status };
  if (status === 'reading' && b.status !== 'reading') {
    if (!open || open.finished) reads.push({ started: on });
    if (b.status === 'finished') {
      changes.currentPage = 0;
      changes.percent = 0;
    }
  }
  if (status === 'finished' && b.status !== 'finished') {
    if (open && !open.finished) open.finished = on;
    else reads.push({ finished: on });
    if (b.percentMode) changes.percent = 100;
    else if (b.pages) changes.currentPage = b.pages;
  }
  changes.reads = reads;
  return changes;
}

export function lastFinished(b: Book): string | undefined {
  for (let i = b.reads.length - 1; i >= 0; i--) if (b.reads[i].finished) return b.reads[i].finished;
  return undefined;
}

export function timesRead(b: Book): number {
  return b.reads.filter((r) => r.finished).length + (b.earlierReadCount ?? 0);
}

/** Every dated finish, newest first. A book read twice appears twice. */
export function finishedDates(books: Book[]): { id: string; title: string; date: string }[] {
  return books
    .flatMap((b) => b.reads.flatMap((r) => (r.finished ? [{ id: b.id, title: b.title, date: r.finished }] : [])))
    .sort((a, b) => b.date.localeCompare(a.date));
}
