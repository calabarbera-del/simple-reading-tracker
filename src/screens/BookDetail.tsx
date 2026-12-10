import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, putBook, removeBook, updateBook } from '../lib/db';
import { STATUS_ICON, STATUS_LABEL, STATUS_ORDER, type Book, type Status } from '../lib/types';
import { Cover, Dialog, Stars, go, useToast } from '../components/ui';
import { progressWords, statusChanges, timesRead } from '../lib/progress';
import { prettyDate } from '../lib/dates';
import UpdatePage from './UpdatePage';

export default function BookDetail({ id }: { id: string }) {
  const book = useLiveQuery(async () => (await db.books.get(id)) ?? null, [id]);
  const toast = useToast();
  const [updating, setUpdating] = useState(false);
  const [editing, setEditing] = useState(false);

  if (book === undefined) return null; // still loading
  if (book === null) {
    return (
      <section>
        <h1 tabIndex={-1}>Book</h1>
        <p>This book isn't in your list. It may have been removed.</p>
        <a className="btn" href="#books">Back to My books</a>
      </section>
    );
  }

  const setStatus = async (s: Status) => {
    if (s === book.status) return;
    const before = book;
    await updateBook(book.id, statusChanges(book, s));
    toast(`Moved to ${STATUS_LABEL[s]}.`, () => putBook(before));
  };

  const remove = async () => {
    const gone = await removeBook(book.id);
    go('books');
    toast(`Removed ${book.title}.`, async () => { if (gone) { await db.books.put(gone); } });
  };

  const details = [
    book.format && book.format,
    book.year && `${book.year}`,
    book.publisher,
    book.pages && `${book.pages} pages`,
    book.isbn13 && `ISBN ${book.isbn13}`,
  ].filter(Boolean);

  const times = timesRead(book);

  return (
    <section>
      <a className="btn" href="#books" style={{ marginBottom: 16 }}>← Back to My books</a>
      <div className="book-card" style={{ gridTemplateColumns: 'minmax(0, 140px) minmax(0, 1fr)', marginBottom: 20 }}>
        <Cover book={book} />
        <div>
          <h1 tabIndex={-1} style={{ fontSize: '1.4rem' }}>{book.title}</h1>
          {book.author && <p style={{ fontSize: '1.1rem' }}>{book.author}{book.otherAuthors ? `, ${book.otherAuthors}` : ''}</p>}
          {details.length > 0 && <p className="muted">{details.join(' · ')}</p>}
          {book.owned && <p className="muted">I own a copy</p>}
        </div>
      </div>

      <div className="card">
        <h2>This book is</h2>
        <div className="tabs" role="radiogroup" aria-label="Reading status" style={{ marginBottom: 0 }}>
          {STATUS_ORDER.map((s) => (
            <button key={s} className="btn" role="radio" aria-checked={book.status === s} aria-pressed={book.status === s} onClick={() => setStatus(s)}>
              <span aria-hidden="true">{STATUS_ICON[s]}</span> {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        {book.status === 'reading' && (
          <div style={{ marginTop: 16 }}>
            <p style={{ fontWeight: 700 }}>{progressWords(book)}</p>
            <button className="btn primary wide" onClick={() => setUpdating(true)}>Update my page</button>
          </div>
        )}
      </div>

      <div className="card">
        <h2>My rating</h2>
        <Stars value={book.rating} onChange={(v) => updateBook(book.id, { rating: v })} />
      </div>

      <Collections book={book} />
      <Notes book={book} />

      <div className="card">
        <h2>When I read it</h2>
        {book.reads.length === 0 && !book.earlierReadCount ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <ul>
            {book.reads.map((r, i) => (
              <li key={i}>
                {r.started && r.finished
                  ? `Read ${prettyDate(r.started)} to ${prettyDate(r.finished)}`
                  : r.finished
                    ? `Finished ${prettyDate(r.finished)}`
                    : r.started
                      ? `Started ${prettyDate(r.started)}`
                      : 'Reading (start date not known)'}
              </li>
            ))}
            {book.earlierReadCount ? <li>Read {book.earlierReadCount === 1 ? 'once' : `${book.earlierReadCount} times`} before (dates not known)</li> : null}
          </ul>
        )}
        {times > 1 && <p className="muted">Read {times} times in all.</p>}
        <p className="muted small">Added {prettyDate(book.dateAdded)}</p>
      </div>

      <div className="stack">
        <button className="btn wide" onClick={() => setEditing(true)}>Change the title, author or pages</button>
        <button className="btn danger wide" onClick={remove}>Remove this book</button>
      </div>

      {updating && <UpdatePage book={book} onClose={() => setUpdating(false)} />}
      <EditDetails book={book} open={editing} onClose={() => setEditing(false)} />
    </section>
  );
}

function Collections({ book }: { book: Book }) {
  const [name, setName] = useState('');
  const all = useLiveQuery(async () => [...new Set((await db.books.toArray()).flatMap((b) => b.collections))].sort(), []);
  const add = async (n: string) => {
    const v = n.trim();
    if (!v || book.collections.includes(v)) return;
    await updateBook(book.id, { collections: [...book.collections, v] });
    setName('');
  };
  const suggestions = (all ?? []).filter((c) => !book.collections.includes(c)).slice(0, 8);
  return (
    <div className="card">
      <h2>Collections</h2>
      <p className="muted small">Your own groups, like "Book club" or "Signed copies".</p>
      {book.collections.length > 0 && (
        <div className="row" style={{ marginBottom: 12 }}>
          {book.collections.map((c) => (
            <span className="chip" key={c}>
              {c}
              <button className="btn" aria-label={`Take out of ${c}`} onClick={() => updateBook(book.id, { collections: book.collections.filter((x) => x !== c) })}>
                Remove
              </button>
            </span>
          ))}
        </div>
      )}
      <form className="row" onSubmit={(e) => { e.preventDefault(); add(name); }}>
        <div style={{ flex: '1 1 220px' }}>
          <label htmlFor="coll-new" className="sr-only">New collection name</label>
          <input id="coll-new" type="text" placeholder="Collection name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn" type="submit" disabled={!name.trim()}>Add</button>
      </form>
      {suggestions.length > 0 && (
        <div className="row" style={{ marginTop: 12 }}>
          {suggestions.map((s) => (
            <button key={s} className="btn" onClick={() => add(s)}>+ {s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notes({ book }: { book: Book }) {
  const [text, setText] = useState(book.notes ?? '');
  const [saved, setSaved] = useState(false);
  useEffect(() => setText(book.notes ?? ''), [book.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = text !== (book.notes ?? '');
  return (
    <div className="card">
      <h2><label htmlFor="notes" style={{ font: 'inherit', margin: 0 }}>My notes</label></h2>
      <p className="muted small">Only you can see these.</p>
      <textarea id="notes" value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={!dirty} onClick={async () => { await updateBook(book.id, { notes: text.trim() || undefined }); setSaved(true); }}>
          Save notes
        </button>
        {saved && !dirty && <span className="ok" role="status">✓ Saved</span>}
      </div>
    </div>
  );
}

function EditDetails({ book, open, onClose }: { book: Book; open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ title: '', author: '', pages: '', year: '', format: '', owned: false });
  useEffect(() => {
    if (open) setF({ title: book.title, author: book.author, pages: book.pages ? String(book.pages) : '', year: book.year ? String(book.year) : '', format: book.format ?? '', owned: !!book.owned });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (!f.title.trim()) return;
    await updateBook(book.id, {
      title: f.title.trim(),
      author: f.author.trim(),
      pages: Number(f.pages) || undefined,
      year: Number(f.year) || undefined,
      format: f.format.trim() || undefined,
      owned: f.owned || undefined,
    });
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title="Change details">
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="field"><label htmlFor="e-t">Title</label><input id="e-t" type="text" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="e-a">Author</label><input id="e-a" type="text" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} /></div>
        <div className="row">
          <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="e-p">Pages</label><input id="e-p" type="number" inputMode="numeric" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} /></div>
          <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="e-y">Year</label><input id="e-y" type="number" inputMode="numeric" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="e-f">Format (for example, Hardcover)</label><input id="e-f" type="text" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} /></div>
        <div className="field">
          <label style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 48 }}>
            <input type="checkbox" style={{ width: 32, height: 32 }} checked={f.owned} onChange={(e) => setF({ ...f, owned: e.target.checked })} />
            I own a copy
          </label>
        </div>
        <button className="btn primary wide" type="submit" disabled={!f.title.trim()}>Save</button>
      </form>
    </Dialog>
  );
}
