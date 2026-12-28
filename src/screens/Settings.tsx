import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { booksToCsv, booksToJson, downloadText } from '../lib/export';
import { loadPrefs, savePrefs, type Prefs, type Theme, type TextSize } from '../prefs';
import { Dialog, useToast } from '../components/ui';
import { TabCard } from '../components/catalog';
import { today } from '../lib/dates';
import ImportFlow from './ImportFlow';

export default function Settings({ importOpen = false }: { importOpen?: boolean }) {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [importing, setImporting] = useState(importOpen);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const count = useLiveQuery(() => db.books.count(), []);
  const toast = useToast();

  const set = (p: Partial<Prefs>) => { const next = { ...prefs, ...p }; setPrefs(next); savePrefs(next); };

  const save = async (kind: 'csv' | 'json') => {
    const books = await db.books.toArray();
    if (kind === 'csv') downloadText(`my-books-${today()}.csv`, booksToCsv(books), 'text/csv;charset=utf-8');
    else downloadText(`my-books-full-copy-${today()}.json`, booksToJson(books), 'application/json');
    toast('Saved. Look for it in your Downloads.');
  };

  return (
    <section className="narrow">
      <h1 tabIndex={-1}>Settings</h1>

      <TabCard title="Bring my books over">
        <p>From Goodreads, The StoryGraph, or any spreadsheet.</p>
        <button className="btn primary wide" onClick={() => setImporting(true)}>Bring my books over</button>
      </TabCard>

      <TabCard title="Text size">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {([[1, 'Large'], [1.15, 'Larger'], [1.3, 'Largest']] as [TextSize, string][]).map(([v, l]) => (
            <button key={l} className="btn" aria-pressed={prefs.textSize === v} onClick={() => set({ textSize: v })}>{l}</button>
          ))}
        </div>
      </TabCard>

      <TabCard title="Colours">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {([['paper', 'Paper (light)'], ['night', 'Night (dark)'], ['contrast', 'Maximum contrast']] as [Theme, string][]).map(([v, l]) => (
            <button key={v} className="btn" aria-pressed={prefs.theme === v} onClick={() => set({ theme: v })}>{l}</button>
          ))}
        </div>
      </TabCard>

      <TabCard title="Sound">
        <p>A soft chime when a barcode is found.</p>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className="btn" aria-pressed={prefs.sound} onClick={() => set({ sound: true })}>On</button>
          <button className="btn" aria-pressed={!prefs.sound} onClick={() => set({ sound: false })}>Off</button>
        </div>
      </TabCard>

      <TabCard title="Save a copy of my books">
        <p>Your list is yours. Save a copy now and then to keep it safe, or to take it to another app.</p>
        <div className="stack">
          <button className="btn wide" onClick={() => save('csv')} disabled={!count}>Save as a spreadsheet (works with Goodreads and others)</button>
          <button className="btn wide" onClick={() => save('json')} disabled={!count}>Save a full copy (to restore here later)</button>
        </div>
      </TabCard>

      <TabCard title="Your privacy">
        <p>Your books are kept only on this device, in this web browser. There are no ads, no tracking and no account.</p>
        <p>
          To find covers and book details, the book's number or the words you search for are sent to{' '}
          <a href="https://openlibrary.org" target="_blank" rel="noreferrer">Open Library</a>, a free, non-profit book catalog. Nothing about you is sent.
        </p>
        <p className="muted">If you clear this browser's history and website data, your books are cleared too. Keep a saved copy.</p>
      </TabCard>

      <TabCard title="Delete everything">
        <p>Removes all {count ?? 0} books from this device.</p>
        <button className="btn danger wide" disabled={!count} onClick={() => setConfirmDelete(true)}>Delete everything</button>
      </TabCard>

      <Dialog open={importing} onClose={() => setImporting(false)} title="Bring my books over">
        <ImportFlow onDone={() => setImporting(false)} />
      </Dialog>

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete everything?">
        <p>This removes all <strong>{count} books</strong>, with their ratings, notes and dates, from this device. It can't be undone.</p>
        <p>You may want to save a copy first.</p>
        <div className="stack">
          <button className="btn wide" onClick={() => save('json')}>Save a copy first</button>
          <button
            className="btn danger wide"
            onClick={async () => { await db.books.clear(); setConfirmDelete(false); toast('All books were deleted.'); }}
          >
            Yes, delete all {count} books
          </button>
          <button className="btn wide" onClick={() => setConfirmDelete(false)}>No, keep them</button>
        </div>
      </Dialog>
    </section>
  );
}
