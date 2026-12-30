import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { STATUS_LABEL } from '../lib/types';
import { Cover, StatusTag } from '../components/ui';
import { DrawerFront, useShelfCounts } from '../components/catalog';
import { SHELVES, type Shelf } from '../lib/shelf';
import { matches } from '../lib/search';

const PAGE = 60;

export default function MyBooks({ shelf: filter, onShelf }: { shelf: Shelf; onShelf: (s: Shelf) => void }) {
  const books = useLiveQuery(() => db.books.toArray(), []);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'title' | 'author' | 'added'>('added');
  const [shown, setShown] = useState(PAGE);
  const [collection, setCollection] = useState('');

  const counts = useShelfCounts();

  // A different drawer starts from the top of its list.
  useEffect(() => setShown(PAGE), [filter]);

  const collections = useMemo(
    () => [...new Set((books ?? []).flatMap((b) => b.collections))].sort((a, b) => a.localeCompare(b)),
    [books],
  );

  const list = useMemo(() => {
    const out = (books ?? []).filter(
      (b) => (filter === 'all' || b.status === filter) && (!collection || b.collections.includes(collection)) && matches(b, q),
    );
    const key = (s: string) => s.replace(/^(the|a|an) /i, '').toLowerCase();
    if (sort === 'title') out.sort((a, b) => key(a.title).localeCompare(key(b.title)));
    else if (sort === 'author') {
      const last = (s: string) => (s.split(',')[0].trim().split(' ').pop() ?? '').toLowerCase();
      out.sort((a, b) => last(a.author).localeCompare(last(b.author)) || key(a.title).localeCompare(key(b.title)));
    } else out.sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || b.updatedAt - a.updatedAt);
    return out;
  }, [books, filter, q, sort, collection]);

  return (
    <section>
      <h1 tabIndex={-1}>{filter === 'all' ? 'My books' : `My books: ${STATUS_LABEL[filter]}`}</h1>
      <div className="with-filters">
      <div>
      {/* On wider screens these drawers are part of the main cabinet. */}
      <div className="cabinet shelves" role="group" aria-label="Show">
        {SHELVES.map((f) => (
          <button key={f} type="button" className="drawer" aria-pressed={filter === f} onClick={() => onShelf(f)}>
            <DrawerFront label={f === 'all' ? 'All' : STATUS_LABEL[f]} count={counts?.[f]} />
          </button>
        ))}
      </div>
      <div className="card">
      <div className="field">
        <label htmlFor="find">Find a book</label>
        <input id="find" type="search" placeholder="Title, author or ISBN" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
      </div>
      <div className="row">
        <div style={{ flex: '1 1 200px' }}>
          <label htmlFor="sort">Order</label>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="added">Newest added first</option>
            <option value="title">By title, A to Z</option>
            <option value="author">By author's last name</option>
          </select>
        </div>
        {collections.length > 0 && (
          <div style={{ flex: '1 1 200px' }}>
            <label htmlFor="coll">Collection</label>
            <select id="coll" value={collection} onChange={(e) => setCollection(e.target.value)}>
              <option value="">All collections</option>
              {collections.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>
      </div>
      </div>

      <div>
      {books && (
        <p aria-live="polite" className="muted">
          {list.length === 1 ? '1 book' : `${list.length} books`}
          {q ? ` match “${q}”` : ''}
        </p>
      )}

      {books && books.length === 0 && (
        <div className="card empty stack">
          <p>No books yet.</p>
          <a className="btn primary wide" href="#add">Add a book</a>
          <a className="btn wide" href="#import">Import my books</a>
        </div>
      )}

      <ul className="list">
        {list.slice(0, shown).map((b) => (
          <li key={b.id}>
            <a className="list-item" href={`#book-${b.id}`} style={{ textDecoration: 'none' }}>
              <Cover book={b} />
              <span>
                <span className="title">{b.title}</span>
                {b.author && <span className="muted" style={{ display: 'block' }}>{b.author}</span>}
                <StatusTag status={b.status} />
                {b.rating ? <span className="muted"> · {'★'.repeat(b.rating)}<span className="sr-only"> {b.rating} stars</span></span> : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {list.length > shown && (
        <button className="btn wide" style={{ marginTop: 16 }} onClick={() => setShown(shown + PAGE)}>
          Show more ({list.length - shown} more)
        </button>
      )}
      </div>
      </div>
    </section>
  );
}
