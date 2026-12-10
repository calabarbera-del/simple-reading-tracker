export type Status = 'want' | 'reading' | 'finished' | 'setaside';

export const STATUS_ORDER: Status[] = ['reading', 'want', 'finished', 'setaside'];

export const STATUS_LABEL: Record<Status, string> = {
  want: 'Want to read',
  reading: 'Reading now',
  finished: 'Finished',
  setaside: 'Set aside',
};

/** Icons always appear next to the word, so colour never carries meaning alone. */
export const STATUS_ICON: Record<Status, string> = {
  want: '☆',
  reading: '▶',
  finished: '✓',
  setaside: '⏸',
};

/** One time through the book. Rereads are separate records. */
export interface ReadRecord {
  started?: string; // YYYY-MM-DD
  finished?: string; // YYYY-MM-DD
}

export interface Book {
  id: string;
  title: string;
  author: string;
  otherAuthors?: string;
  isbn13?: string;
  isbn10?: string;
  publisher?: string;
  year?: number;
  pages?: number;
  format?: string; // Hardcover, Paperback, ...
  coverUrl?: string;
  openLibraryKey?: string;

  status: Status;
  /** Progress: a page number, or a percent when percentMode is on. */
  currentPage?: number;
  percentMode?: boolean;
  percent?: number;

  rating?: number; // 1-5 whole stars; undefined = no rating
  notes?: string; // private notes and reviews, never shared
  collections: string[];
  owned?: boolean;

  dateAdded: string; // YYYY-MM-DD
  reads: ReadRecord[];
  /** "Read N times before" carried over from Goodreads, which keeps no dates. */
  earlierReadCount?: number;

  /** Where an imported book came from, so importing the same file twice adds nothing. */
  sourceKey?: string;
  updatedAt: number;
}

export type NewBook = Omit<Book, 'id' | 'updatedAt' | 'reads' | 'collections' | 'dateAdded'> &
  Partial<Pick<Book, 'reads' | 'collections' | 'dateAdded'>>;
