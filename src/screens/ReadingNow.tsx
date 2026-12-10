import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import type { Book } from '../lib/types';
import { Cover } from '../components/ui';
import { progressFraction, progressWords } from '../lib/progress';
import UpdatePage from './UpdatePage';

export default function ReadingNow() {
  const books = useLiveQuery(() => db.books.where('status').equals('reading').reverse().sortBy('updatedAt'), []);
  const total = useLiveQuery(() => db.books.count(), []);
  const [updating, setUpdating] = useState<Book | null>(null);

  return (
    <section>
      <h1 tabIndex={-1}>Reading now</h1>
      {books === undefined ? null : books.length === 0 ? (
        <div className="card empty">
          <img className="mascot" src="./icon.svg" alt="Charlie, the ChapterCat, reading a book" />
          <p style={{ fontSize: '1.15rem' }}>
            {total ? 'You are not reading anything right now.' : 'Welcome! Let’s put your books in.'}
          </p>
          <div className="stack">
            {!total && <a className="btn primary wide" href="#import">Import my books from Goodreads or StoryGraph</a>}
            <a className={`btn wide ${total ? 'primary' : ''}`} href="#add">Add a book</a>
            {!!total && <a className="btn wide" href="#books">Pick one from My books</a>}
          </div>
        </div>
      ) : (
        books.map((b) => {
          const f = progressFraction(b);
          const words = progressWords(b);
          return (
            <article className="card book-card" key={b.id} aria-label={b.title}>
              <a href={`#book-${b.id}`} aria-label={`Details for ${b.title}`} tabIndex={-1}>
                <Cover book={b} />
              </a>
              <div>
                <h2 className="title">{b.title}</h2>
                {b.author && <p className="muted" style={{ margin: 0 }}>{b.author}</p>}
                <div
                  className="bar"
                  role="progressbar"
                  aria-label={`Progress in ${b.title}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={f != null ? Math.round(f * 100) : undefined}
                  aria-valuetext={words}
                >
                  <span style={{ width: `${(f ?? 0) * 100}%` }} />
                </div>
                <p style={{ margin: 0, fontWeight: 700 }}>
                  {words}
                  {f != null && !b.percentMode && b.pages ? ` · ${Math.round(f * 100)}%` : ''}
                </p>
              </div>
              <div className="actions row">
                <button
                  className="btn primary"
                  style={{ flex: '1 1 220px' }}
                  onClick={() => setUpdating(b)}
                  aria-label={`Update page for ${b.title}, ${words}`}
                >
                  Update my page
                </button>
                <a className="btn" style={{ flex: '1 1 140px' }} href={`#book-${b.id}`}>
                  Details
                </a>
              </div>
            </article>
          );
        })
      )}
      {updating && <UpdatePage book={updating} onClose={() => setUpdating(null)} />}
    </section>
  );
}
