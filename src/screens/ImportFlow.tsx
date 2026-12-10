import { useState } from 'react';
import { ImportError, parseImportFile, runImport, summarize, type ParsedImport, type ImportResult } from '../lib/importers';
import { fillInDetails } from '../lib/openlibrary';
import { STATUS_LABEL, STATUS_ORDER } from '../lib/types';

type Source = 'goodreads' | 'storygraph' | 'spreadsheet' | 'backup';
type Step = 'pick' | 'file' | 'preview' | 'working' | 'done';

const STEPS: Record<Source, { name: string; steps: string[]; note?: string; accept: string }> = {
  goodreads: {
    name: 'Goodreads',
    steps: [
      'On a computer, go to goodreads.com and sign in.',
      'Click "My Books" at the top, then "Import and export" on the left side (near the bottom).',
      'Click the "Export Library" button. After a minute, a link appears: click it to save the file. It is called goodreads_library_export.csv.',
      'Come back here and choose that file below.',
    ],
    note: 'Goodreads includes your shelves, ratings, reviews, dates and private notes. It does not include page-by-page progress updates, quotes or friends, so those won’t come over.',
    accept: '.csv,text/csv',
  },
  storygraph: {
    name: 'The StoryGraph',
    steps: [
      'Go to app.thestorygraph.com and sign in.',
      'Open your profile picture menu and choose "Manage Account".',
      'Scroll to "Manage Your Data" and choose "Export StoryGraph Library". Then press "Generate export" and save the file when it is ready.',
      'Come back here and choose that file below.',
    ],
    accept: '.csv,text/csv',
  },
  spreadsheet: {
    name: 'Another spreadsheet',
    steps: [
      'Save your spreadsheet as a CSV file (in Excel or Numbers: File, then Save As or Export, then CSV).',
      'Make sure the first row has column names, and one of them is "Title". "Author", "ISBN", "Status" and "Rating" are used too, if you have them.',
      'Choose that file below.',
    ],
    accept: '.csv,text/csv',
  },
  backup: {
    name: 'A copy saved from this app',
    steps: ['Choose the copy you saved from Settings, "Save a copy of my books". Either the spreadsheet or the full copy works.'],
    accept: '.json,.csv,application/json,text/csv',
  },
};

export default function ImportFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>('pick');
  const [source, setSource] = useState<Source>('goodreads');
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [covers, setCovers] = useState<[number, number] | null>(null);

  async function readFile(file: File) {
    setError(null);
    try {
      const text = await file.text();
      const p = parseImportFile(text, file.name);
      if (p.books.length === 0) throw new ImportError('We didn’t find any books in this file.');
      setParsed(p);
      setStep('preview');
    } catch (e) {
      setError(e instanceof ImportError ? e.message : 'This file could not be read. Please check it is the right file.');
    }
  }

  async function go() {
    if (!parsed) return;
    setStep('working');
    const r = await runImport(parsed, (d, t) => setProgress([d, t]));
    setResult(r);
    setStep('done');
    if (r.added.length) fillInDetails((d, t) => setCovers([d, t])).then(() => setCovers((c) => (c ? [c[1], c[1]] : c)));
  }

  if (step === 'pick') {
    return (
      <div>
        <p>Where are your books now?</p>
        <div className="tiles">
          {(Object.keys(STEPS) as Source[]).map((s) => (
            <button key={s} className="btn big" onClick={() => { setSource(s); setStep('file'); }}>
              {STEPS[s].name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const info = STEPS[source];

  if (step === 'file') {
    return (
      <div>
        <h3>From {info.name}</h3>
        <ol className="steps">{info.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        {info.note && <p className="card" style={{ background: 'var(--soft)' }}>{info.note}</p>}
        <label htmlFor="file" className="btn primary wide" style={{ cursor: 'pointer' }}>Choose the file</label>
        <input
          id="file"
          type="file"
          accept={info.accept}
          className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ''; }}
        />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn wide" style={{ marginTop: 12 }} onClick={() => { setError(null); setStep('pick'); }}>← Choose a different place</button>
      </div>
    );
  }

  if (step === 'preview' && parsed) {
    const s = summarize(parsed);
    const parts = STATUS_ORDER.filter((k) => s.byStatus[k]).map((k) => `${s.byStatus[k].toLocaleString()} ${STATUS_LABEL[k]}`);
    return (
      <div>
        <p style={{ fontSize: '1.2rem' }}>
          We found <strong>{s.total.toLocaleString()} {s.total === 1 ? 'book' : 'books'}</strong>: {parts.join(', ')}.
        </p>
        {(s.rated > 0 || s.notes > 0) && (
          <p>
            {s.rated > 0 && `${s.rated.toLocaleString()} ${s.rated === 1 ? 'rating' : 'ratings'}`}
            {s.rated > 0 && s.notes > 0 && ' and '}
            {s.notes > 0 && `${s.notes.toLocaleString()} ${s.notes === 1 ? 'review or note' : 'reviews or notes'}`} will come along. Notes stay private.
          </p>
        )}
        {parsed.skippedRows.length > 0 && (
          <p className="muted">{parsed.skippedRows.length} rows had no title and will be left out.</p>
        )}
        <p className="muted">Books already in your list won't be added twice, and nothing you've changed here will be replaced.</p>
        <div className="stack">
          <button className="btn primary wide" onClick={go}>Bring them in</button>
          <button className="btn wide" onClick={() => setStep('file')}>Choose a different file</button>
        </div>
      </div>
    );
  }

  if (step === 'working') {
    const [d, t] = progress;
    return (
      <div role="status">
        <p style={{ fontSize: '1.2rem' }}>Adding your books… {d.toLocaleString()} of {t.toLocaleString()}</p>
        <div className="bar"><span style={{ width: `${t ? (d / t) * 100 : 0}%` }} /></div>
      </div>
    );
  }

  if (step === 'done' && result && parsed) {
    const noIsbn = result.added.filter((b) => !b.isbn13).length;
    return (
      <div>
        <p className="ok" style={{ fontSize: '1.25rem' }} role="status">
          ✓ Done. {result.added.length.toLocaleString()} {result.added.length === 1 ? 'book was' : 'books were'} added.
        </p>
        {result.alreadyHad > 0 && <p>{result.alreadyHad.toLocaleString()} were already in your list, so we left them as they were.</p>}
        {noIsbn > 0 && <p>{noIsbn.toLocaleString()} books had no ISBN number (often e-book editions). They are all here, but may not show a cover.</p>}
        {covers && covers[0] < covers[1] && (
          <p className="muted" role="status">Finding covers in the background: {covers[0].toLocaleString()} of {covers[1].toLocaleString()} looked up. You can carry on.</p>
        )}
        <div className="stack">
          <a className="btn primary wide" href="#books" onClick={onDone}>See my books</a>
        </div>
      </div>
    );
  }
  return null;
}
