import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { addBook, findByIsbn, removeBook } from '../lib/db';
import { STATUS_LABEL, type Book, type Status } from '../lib/types';
import { Cover, useToast } from '../components/ui';
import { LookupError, foundToNewBook, lookupIsbn, searchBooks, type FoundBook } from '../lib/openlibrary';
import { isbnProblem, toIsbn13 } from '../lib/isbn';
import { loadPrefs, buzz, chime } from '../prefs';
// The barcode reader is large, so it only downloads when the camera is opened.
const Scanner = lazy(() => import('./Scanner'));

type Mode = 'choose' | 'scan' | 'search' | 'isbn' | 'manual';

export default function AddBook({ start }: { start?: string }) {
  const initial: Mode = start === 'scan' || start === 'search' || start === 'isbn' || start === 'manual' ? start : 'choose';
  const [mode, setMode] = useState<Mode>(initial);
  const [found, setFound] = useState<FoundBook | null>(null);
  const [notFoundIsbn, setNotFoundIsbn] = useState<string | null>(null);
  const [scanKey, setScanKey] = useState(0);
  const toast = useToast();

  const open = (m: Mode) => { setFound(null); setNotFoundIsbn(null); setMode(m); };

  const onIsbn = useCallback(async (isbn: string) => {
    if (loadPrefs().sound) chime();
    buzz();
    try {
      const f = await lookupIsbn(isbn);
      if (f) setFound(f);
      else setNotFoundIsbn(isbn);
    } catch (e) {
      toast(e instanceof LookupError ? e.message : 'Something went wrong looking that up.');
      setNotFoundIsbn(isbn);
    }
  }, [toast]);

  const added = (b: Book) => {
    const again = mode === 'scan' ? 'Scan another?' : '';
    setFound(null);
    setNotFoundIsbn(null);
    if (mode === 'scan') setScanKey((k) => k + 1);
    toast(`Added ${b.title} to ${STATUS_LABEL[b.status]}. ${again}`.trim(), () => removeBook(b.id));
  };

  const heading = { choose: 'Add a book', scan: 'Scan the barcode', search: 'Type the title or author', isbn: 'Type the ISBN number', manual: 'Add it yourself' }[mode];

  return (
    <section className="narrow">
      <h1 tabIndex={-1}>{heading}</h1>
      {mode !== 'choose' && (
        <button className="btn" style={{ marginBottom: 16 }} onClick={() => open('choose')}>← Other ways to add</button>
      )}

      {found ? (
        <Confirm book={found} onAdded={added} onCancel={() => { setFound(null); if (mode === 'scan') setScanKey((k) => k + 1); }} />
      ) : notFoundIsbn ? (
        <div className="card">
          <p style={{ fontSize: '1.1rem' }}>We couldn't find this book (ISBN {notFoundIsbn}). Add it yourself?</p>
          <Manual isbn={notFoundIsbn} onAdded={added} />
          <button className="btn wide" style={{ marginTop: 12 }} onClick={() => { setNotFoundIsbn(null); setScanKey((k) => k + 1); }}>Try again</button>
        </div>
      ) : (
        <>
          {mode === 'choose' && (
            <div className="stack">
              <button className="btn big" onClick={() => open('scan')}><span className="ico" aria-hidden="true">▦</span> Scan the barcode</button>
              <button className="btn big" onClick={() => open('search')}><span className="ico" aria-hidden="true">Aa</span> Type the title or author</button>
              <button className="btn big" onClick={() => open('isbn')}><span className="ico" aria-hidden="true">#</span> Type the ISBN number</button>
              <p className="card" style={{ marginTop: 8 }}>
                Have a list on Goodreads or The StoryGraph? <a href="#import">Bring all your books over at once</a>.
              </p>
            </div>
          )}
          {mode === 'scan' && (
            <Suspense fallback={<p role="status">Starting the camera…</p>}>
              <Scanner key={scanKey} onIsbn={onIsbn} onTypeInstead={() => open('isbn')} />
            </Suspense>
          )}
          {mode === 'isbn' && <div className="card"><IsbnEntry onIsbn={onIsbn} /></div>}
          {mode === 'search' && <Search onPick={setFound} onManual={() => open('manual')} />}
          {mode === 'manual' && <div className="card"><Manual onAdded={added} /></div>}
        </>
      )}
    </section>
  );
}

function StatusPicker({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '0 0 16px' }}>
      <legend style={{ fontWeight: 700, marginBottom: 8 }}>Put it on</legend>
      <div className="tabs" style={{ marginBottom: 0 }}>
        {(['want', 'reading', 'finished', 'setaside'] as Status[]).map((s) => (
          <button key={s} type="button" className="btn" aria-pressed={value === s} onClick={() => onChange(s)}>
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Confirm({ book, onAdded, onCancel }: { book: FoundBook; onAdded: (b: Book) => void; onCancel: () => void }) {
  const [status, setStatus] = useState<Status>('want');
  const [dupes, setDupes] = useState<Book[] | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    primary.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (book.isbn13) findByIsbn(book.isbn13).then(setDupes);
    else setDupes([]);
  }, [book]);
  const edition = [book.format, book.year, book.publisher].filter(Boolean).join(', ');
  return (
    <div className="card" role="region" aria-label="Is this your book?">
      <p className="ok" style={{ textAlign: 'center', fontSize: '1.2rem', marginTop: 0 }}>✓ Found it</p>
      <div className="confirm-cover"><Cover book={book} /></div>
      <p className="confirm-title">{book.title}</p>
      {book.author && <p style={{ textAlign: 'center', fontSize: '1.15rem' }}>{book.author}</p>}
      {edition && <p className="muted" style={{ textAlign: 'center' }}>{edition}</p>}
      {dupes && dupes.length > 0 && (
        <p className="card" style={{ background: 'var(--soft)', fontWeight: 700 }}>
          You already have this book ({STATUS_LABEL[dupes[0].status]}). Add another copy?
        </p>
      )}
      <StatusPicker value={status} onChange={setStatus} />
      <div className="stack">
        <button ref={primary} className="btn primary wide" onClick={async () => onAdded(await addBook(foundToNewBook(book, status)))}>
          {dupes && dupes.length ? 'Add another copy' : 'Add to my books'}
        </button>
        <button className="btn wide" onClick={onCancel}>Not this one</button>
      </div>
    </div>
  );
}

function IsbnEntry({ onIsbn }: { onIsbn: (isbn: string) => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = isbnProblem(v);
  const ok = !problem;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); const i = toIsbn13(v); if (i) { setBusy(true); await onIsbn(i); setBusy(false); } }}>
      <div className="field">
        <label htmlFor="isbn">The number under the barcode</label>
        <input
          id="isbn"
          className="page-input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={v}
          onChange={(e) => setV(e.target.value.replace(/[^0-9Xx -]/g, ''))}
          aria-describedby="isbn-hint"
        />
        <p id="isbn-hint" className={ok ? 'ok' : v.replace(/\D/g, '').length >= 10 ? 'error' : 'hint'} aria-live="polite">
          {ok ? '✓ That looks right.' : problem}
        </p>
      </div>
      <button className="btn primary wide" type="submit" disabled={!ok || busy}>{busy ? 'Looking it up…' : 'Find this book'}</button>
    </form>
  );
}

function Search({ onPick, onManual }: { onPick: (f: FoundBook) => void; onManual: () => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<FoundBook[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const run = async () => {
    if (!q.trim()) return;
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    setBusy(true); setErr(null);
    try {
      setResults(await searchBooks(q, ctrl.current.signal));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr(e instanceof LookupError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div className="field">
          <label htmlFor="q">Title, author, or both</label>
          <input id="q" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: gilead robinson" />
          <p className="hint small">Part of the title or just the author's last name is fine.</p>
        </div>
        <button className="btn primary wide" type="submit" disabled={!q.trim() || busy}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      {err && <p className="card error" role="alert">{err}</p>}
      {results && (
        <div style={{ marginTop: 20 }}>
          <p aria-live="polite" style={{ fontWeight: 700 }}>
            {results.length ? 'Which one is on your shelf?' : 'No books found. Check the spelling, or add it yourself.'}
          </p>
          <ul className="list">
            {results.map((r, i) => (
              <li key={(r.openLibraryKey ?? '') + i}>
                <button className="list-item" onClick={() => onPick(r)}>
                  <Cover book={r} />
                  <span>
                    <span className="title">{r.title}</span>
                    {r.author && <span className="muted" style={{ display: 'block' }}>{r.author}</span>}
                    {r.year && <span className="muted">First published {r.year}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button className="btn wide" style={{ marginTop: 16 }} onClick={onManual}>Not here? Add it yourself</button>
        </div>
      )}
    </div>
  );
}

function Manual({ isbn, onAdded }: { isbn?: string; onAdded: (b: Book) => void }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [status, setStatus] = useState<Status>('want');
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      if (!title.trim()) return;
      const b = await addBook({ title: title.trim(), author: author.trim(), pages: Number(pages) || undefined, isbn13: isbn, status });
      setTitle(''); setAuthor(''); setPages('');
      onAdded(b);
    }}>
      <div className="field"><label htmlFor="m-t">Title</label><input id="m-t" type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor="m-a">Author</label><input id="m-a" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} /></div>
      <div className="field"><label htmlFor="m-p">Number of pages (optional)</label><input id="m-p" type="number" inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value)} /></div>
      <StatusPicker value={status} onChange={setStatus} />
      <button className="btn primary wide" type="submit" disabled={!title.trim()}>Add to my books</button>
      {!isbn && <p className="hint small">Only the title is needed. You can add more later.</p>}
      {isbn && <p className="hint small">ISBN {isbn} will be saved with it.</p>}
    </form>
  );
}
