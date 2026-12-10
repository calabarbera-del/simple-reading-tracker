import { beforeEach, describe, expect, it } from 'vitest';
import { parseCsv } from '../csv';
import { isbnProblem, toIsbn13, isbn13to10, cleanIsbn } from '../isbn';
import { parseImportFile, runImport, summarize, ImportError } from '../importers';
import { booksToCsv, booksToJson } from '../export';
import { db, makeBook } from '../db';
import { statusChanges, timesRead } from '../progress';

const GOODREADS = `﻿Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies
101,"Gilead",Marilynne Robinson,"Robinson, Marilynne",,"=""0374153892""","=""9780374153892""",5,4.01,FSG,Hardcover,247,2004,2004,2021/03/04,2020/01/02,"book-club, favorites","book-club (#1)",read,"Loved it.<br/>Second line, with a comma.",,Signed copy,2,1
102,The Lantern,Some Author,"Author, Some",,"=""""","=""""",0,3.5,,Kindle Edition,340,2019,2019,,2022/05/06,currently-reading,,currently-reading,,,,0,0
103,"Quoted ""Title""",A. Writer,,,,,0,4,,Paperback,,,,,2022/07/08,to-read,,to-read,,,,0,0
104,Gave Up,B. Writer,,,,,1,3,,Paperback,,,,,2022/07/08,dnf,,dnf,,,,0,0
105,Read No Date,C. Writer,,,,,4,3,,Paperback,,,,,2018/01/01,,,read,"Multi
line review",,,1,0
`;

const STORYGRAPH = `Title,Authors,Contributors,ISBN/UID,Format,Read Status,Date Added,Last Date Read,Dates Read,Read Count,Moods,Pace,Character- or Plot-Driven?,Strong Character Development?,Loveable Characters?,Diverse Characters?,Flawed Characters?,Star Rating,Review,Content Warnings,Content Warning Description,Tags,Owned?
Piranesi,Susanna Clarke,,9781635575996,hardcover,read,2021/01/01,2021/02/03,2021/01/20-2021/02/03,1,,,,,,,,4.5,Strange and lovely,,,"fantasy, re-read",Yes
Middlemarch,George Eliot,,,paperback,currently-reading,2023/01/01,,,0,,,,,,,,,,,,,No
Ulysses,James Joyce,,,paperback,did-not-finish,2023/01/01,,,0,,,,,,,,,,,,,No
`;

beforeEach(async () => {
  await db.books.clear();
  await db.settings.clear();
});

describe('csv', () => {
  it('handles quotes, commas, newlines and BOM', () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","line1\nline2"\r\n"say ""hi""",z\n');
    expect(rows).toEqual([['a', 'b'], ['x, y', 'line1\nline2'], ['say "hi"', 'z']]);
  });
});

describe('isbn', () => {
  it('validates and converts', () => {
    expect(cleanIsbn('="0374153892"')).toBe('0374153892');
    expect(toIsbn13('0-374-15389-2')).toBe('9780374153892');
    expect(toIsbn13('9780374153892')).toBe('9780374153892');
    expect(toIsbn13('9780374153893')).toBeNull();
    expect(isbn13to10('9780374153892')).toBe('0374153892');
    expect(isbnProblem('97803741538')).toMatch(/11 digits/);
    expect(isbnProblem('9780374153893')).toMatch(/looks wrong/);
    expect(isbnProblem('9780374153892')).toBeNull();
    expect(toIsbn13('080442957X')).toBe('9780804429573');
  });
});

describe('goodreads import', () => {
  it('maps shelves, ratings, dates, reviews and rereads', () => {
    const p = parseImportFile(GOODREADS, 'goodreads_library_export.csv');
    expect(p.source).toBe('goodreads');
    expect(p.books).toHaveLength(5);
    const [gilead, lantern, quoted, gaveUp, noDate] = p.books;
    expect(gilead.status).toBe('finished');
    expect(gilead.isbn13).toBe('9780374153892');
    expect(gilead.rating).toBe(5);
    expect(gilead.collections).toEqual(['book-club', 'favorites']);
    expect(gilead.notes).toBe('Loved it.\nSecond line, with a comma.\n\nSigned copy');
    expect(gilead.reads).toEqual([{ finished: '2021-03-04' }]);
    expect(gilead.earlierReadCount).toBe(1);
    expect(gilead.owned).toBe(true);
    expect(gilead.dateAdded).toBe('2020-01-02');
    expect(lantern.status).toBe('reading');
    expect(lantern.isbn13).toBeUndefined();
    expect(lantern.rating).toBeUndefined();
    expect(quoted.title).toBe('Quoted "Title"');
    expect(quoted.status).toBe('want');
    expect(gaveUp.status).toBe('setaside');
    expect(gaveUp.collections).toEqual([]);
    // Never substitute Date Added for a missing Date Read.
    expect(noDate.reads).toEqual([]);
    expect(noDate.earlierReadCount).toBe(1);
    expect(noDate.notes).toBe('Multi\nline review');
    const s = summarize(p);
    expect(s.byStatus).toEqual({ finished: 2, reading: 1, want: 1, setaside: 1 });
  });

  it('importing twice adds nothing, and never overwrites edits', async () => {
    const p = parseImportFile(GOODREADS);
    const first = await runImport(p);
    expect(first.added).toHaveLength(5);
    const g = first.added[0];
    await db.books.update(g.id, { rating: 2 });
    const second = await runImport(parseImportFile(GOODREADS));
    expect(second.added).toHaveLength(0);
    expect(second.alreadyHad).toBe(5);
    expect((await db.books.get(g.id))!.rating).toBe(2);
  });
});

describe('storygraph import', () => {
  it('maps statuses, rounds stars, keeps tags and owned', () => {
    const p = parseImportFile(STORYGRAPH);
    expect(p.source).toBe('storygraph');
    const [pir, mid, uly] = p.books;
    expect(pir.status).toBe('finished');
    expect(pir.rating).toBe(5);
    expect(pir.collections).toEqual(['fantasy', 're-read']);
    expect(pir.owned).toBe(true);
    expect(pir.reads).toEqual([{ finished: '2021-02-03' }]);
    expect(mid.status).toBe('reading');
    expect(uly.status).toBe('setaside');
  });
});

describe('generic spreadsheet', () => {
  it('needs only a Title column', () => {
    const p = parseImportFile('title,author\nEmma,Jane Austen\n,Nobody\n');
    expect(p.source).toBe('spreadsheet');
    expect(p.books).toHaveLength(1);
    expect(p.books[0].status).toBe('want');
    expect(p.skippedRows).toEqual([3]);
  });
  it('explains when there is no title column', () => {
    expect(() => parseImportFile('foo,bar\n1,2\n')).toThrow(ImportError);
  });
});

describe('export round trip', () => {
  it('CSV and JSON come back as the same books without duplicates', async () => {
    await runImport(parseImportFile(GOODREADS));
    const books = await db.books.toArray();
    const csv = booksToCsv(books);
    const json = booksToJson(books);
    // Re-importing into the same library adds nothing.
    expect((await runImport(parseImportFile(csv, 'x.csv'))).added).toHaveLength(0);
    expect((await runImport(parseImportFile(json, 'x.json'))).added).toHaveLength(0);
    // Into an empty library, everything comes back.
    await db.books.clear();
    const fromCsv = parseImportFile(csv, 'x.csv');
    expect(fromCsv.source).toBe('ours');
    const back = await runImport(fromCsv);
    expect(back.added).toHaveLength(5);
    const gilead = back.added.find((b) => b.title === 'Gilead')!;
    expect(gilead.rating).toBe(5);
    expect(gilead.collections).toEqual(['book-club', 'favorites']);
    expect(timesRead(gilead)).toBe(2);
    await db.books.clear();
    const fromJson = await runImport(parseImportFile(json, 'x.json'));
    expect(fromJson.added).toHaveLength(5);
  });
});

describe('progress', () => {
  it('records starts, finishes and rereads', () => {
    let b = makeBook({ title: 'T', author: 'A', status: 'want', pages: 100 });
    b = { ...b, ...statusChanges(b, 'reading', '2024-01-01') };
    expect(b.reads).toEqual([{ started: '2024-01-01' }]);
    b = { ...b, ...statusChanges(b, 'finished', '2024-02-01') };
    expect(b.reads).toEqual([{ started: '2024-01-01', finished: '2024-02-01' }]);
    expect(b.currentPage).toBe(100);
    b = { ...b, ...statusChanges(b, 'reading', '2025-01-01') };
    expect(b.reads).toHaveLength(2);
    expect(b.currentPage).toBe(0);
    expect(timesRead(b)).toBe(1);
  });
});

describe('rename to ChapterCat', () => {
  it('still restores spreadsheets saved before the rename', async () => {
    const old = 'Book Id,Title,Author,Exclusive Shelf,Bookshelves,Simple Reading Tracker Id,Simple Reading Tracker Status\n,Emma,Jane Austen,set-aside,set-aside,abc-123,setaside\n';
    const p = parseImportFile(old, 'old.csv');
    expect(p.source).toBe('ours');
    expect(p.books[0].status).toBe('setaside');
    expect(p.books[0].sourceKey).toBe('ours:abc-123');
  });
});
