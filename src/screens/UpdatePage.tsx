import { useState } from 'react';
import type { Book } from '../lib/types';
import { Dialog, Stars, useToast } from '../components/ui';
import { Stamp } from '../components/catalog';
import { today } from '../lib/dates';
import { db, putBook, updateBook } from '../lib/db';
import { reachesEnd, statusChanges } from '../lib/progress';

type Step = 'page' | 'askFinish' | 'finish';

export default function UpdatePage({ book, start = 'page', onClose }: { book: Book; start?: Step; onClose: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<Step>(start);
  const [percentMode, setPercentMode] = useState(!!book.percentMode);
  const [value, setValue] = useState<string>(String((percentMode ? book.percent : book.currentPage) ?? ''));
  const [pages, setPages] = useState<string>(book.pages ? String(book.pages) : '');
  const [rating, setRating] = useState<number | undefined>(book.rating);
  const [thought, setThought] = useState('');

  const n = Number(value);
  const total = Number(pages) || undefined;
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0 && (percentMode ? n <= 100 : !total || n <= total);

  const problem = value.trim() === ''
    ? null
    : !Number.isFinite(n) || n < 0
      ? 'Please type a number.'
      : percentMode && n > 100
        ? 'Percent goes up to 100.'
        : !percentMode && total && n > total
          ? `This book has ${total} pages. Is the total wrong? You can change it below.`
          : null;

  const nudge = (d: number) => {
    const cur = Number(value) || 0;
    let next = Math.max(0, cur + d);
    if (percentMode) next = Math.min(100, next);
    else if (total) next = Math.min(total, next);
    setValue(String(next));
  };

  async function save() {
    if (!valid) return;
    const prev = { currentPage: book.currentPage, percent: book.percent, percentMode: book.percentMode, pages: book.pages };
    const changes: Partial<Book> = percentMode
      ? { percentMode: true, percent: n }
      : { percentMode: false, currentPage: n, pages: total ?? book.pages };
    await updateBook(book.id, changes);
    const updated = { ...book, ...changes };
    if (reachesEnd(updated, n)) {
      setStep('askFinish');
      return;
    }
    onClose();
    toast(percentMode ? `Saved: ${n}% of ${book.title}.` : `Saved: page ${n} of ${book.title}.`, () => updateBook(book.id, prev));
  }

  async function finish() {
    const fresh = (await db.books.get(book.id)) ?? book;
    const notes = thought.trim() ? [fresh.notes, thought.trim()].filter(Boolean).join('\n\n') : fresh.notes;
    await updateBook(book.id, { ...statusChanges(fresh, 'finished'), rating, notes });
    onClose();
    toast(`Well done! ${book.title} is now on your Finished shelf.`, () => putBook(fresh));
  }

  return (
    <Dialog open onClose={onClose} title={step === 'page' ? 'Update my page' : step === 'askFinish' ? 'Did you finish?' : 'Finished!'}>
      {step === 'page' && (
        <form onSubmit={(e) => { e.preventDefault(); save(); }}>
          <p style={{ fontWeight: 700 }}>{book.title}</p>
          <div className="field">
            <label htmlFor="pg">{percentMode ? 'How far are you, in percent?' : 'What page are you on?'}</label>
            <input
              id="pg"
              className="page-input"
              type="number"
              inputMode="numeric"
              pattern="[0-9]*"
              min={0}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-describedby="pg-hint"
            />
            <p id="pg-hint" className={problem ? 'error' : 'hint'}>
              {problem ?? (percentMode ? 'Type a number from 0 to 100.' : total ? `This book has ${total} pages.` : '')}
            </p>
          </div>
          <div className="row" style={{ marginBottom: 16 }}>
            <button type="button" className="btn" onClick={() => nudge(percentMode ? 5 : 10)}>
              + {percentMode ? '5%' : '10 pages'}
            </button>
            <button type="button" className="btn" onClick={() => nudge(percentMode ? 1 : 1)}>
              + {percentMode ? '1%' : '1 page'}
            </button>
            <button type="button" className="btn" onClick={() => nudge(percentMode ? -1 : -1)}>
              − {percentMode ? '1%' : '1 page'}
            </button>
          </div>
          {!percentMode && (
            <div className="field">
              <label htmlFor="tot">Pages in the book</label>
              <input id="tot" type="number" inputMode="numeric" min={1} value={pages} onChange={(e) => setPages(e.target.value)} />
            </div>
          )}
          <button
            type="button"
            className="linkbtn"
            onClick={() => {
              setPercentMode(!percentMode);
              setValue(String((!percentMode ? book.percent : book.currentPage) ?? ''));
            }}
          >
            {percentMode ? 'Use page numbers instead' : 'No page numbers? Use percent instead'}
          </button>
          <div className="stack" style={{ marginTop: 16 }}>
            <button type="submit" className="btn primary wide" disabled={!valid}>Save</button>
          </div>
        </form>
      )}

      {step === 'askFinish' && (
        <div className="stack">
          <p>You reached the end of <strong>{book.title}</strong>.</p>
          <button className="btn primary wide" onClick={() => setStep('finish')}>Yes, finished</button>
          <button className="btn wide" onClick={() => { onClose(); toast('Saved.'); }}>Not yet</button>
        </div>
      )}

      {step === 'finish' && (
        <form onSubmit={(e) => { e.preventDefault(); finish(); }}>
          <p style={{ fontWeight: 700 }}>{book.title}</p>
          <p className="big-stamp"><span>Finished</span><Stamp date={today()} /></p>
          <p>Would you like to rate it? Both of these are optional.</p>
          <div className="field">
            <Stars value={rating} onChange={setRating} />
          </div>
          <div className="field">
            <label htmlFor="th">Add a thought (only you will see it)</label>
            <textarea id="th" value={thought} onChange={(e) => setThought(e.target.value)} />
          </div>
          <button type="submit" className="btn primary wide">Save and move to Finished</button>
        </form>
      )}
    </Dialog>
  );
}
