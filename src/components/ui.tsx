import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Book, Status } from '../lib/types';
import { STATUS_ICON, STATUS_LABEL } from '../lib/types';

/* Cloth colours for books without a cover picture. White text on each is at least 7:1. */
const CLOTH = ['#2C5872', '#6B3A1E', '#5A2340', '#3B4A2A', '#7A3B12', '#2B2B4E'];
const cloth = (title: string) => CLOTH[[...title].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % CLOTH.length];

/* ---------- Cover: the real cover, or a drawn one with the title ---------- */
export function Cover({ book, className = '' }: { book: Pick<Book, 'title' | 'coverUrl'>; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [book.coverUrl]);
  if (!book.coverUrl || failed) {
    return (
      <div className={`cover drawn ${className}`} style={{ '--cloth': cloth(book.title) } as CSSProperties} aria-hidden="true">
        {book.title.slice(0, 60)}
      </div>
    );
  }
  return (
    <img
      className={`cover ${className}`}
      src={book.coverUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onLoad={(e) => {
        // Open Library returns a 1x1 image when it has no cover.
        if ((e.target as HTMLImageElement).naturalWidth < 5) setFailed(true);
      }}
    />
  );
}

export function StatusTag({ status }: { status: Status }) {
  return (
    <span className="status-tag">
      <span aria-hidden="true">{STATUS_ICON[status]}</span> {STATUS_LABEL[status]}
    </span>
  );
}

/* ---------- Stars: whole stars, tap the same star again to clear ---------- */
export function Stars({ value, onChange, label = 'Your rating' }: { value?: number; onChange: (v?: number) => void; label?: string }) {
  return (
    <div>
      <div className="stars" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            className={value && n <= value ? 'lit' : ''}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onClick={() => onChange(value === n ? undefined : n)}
          >
            {value && n <= value ? '★' : '☆'}
          </button>
        ))}
      </div>
      <p className="hint small">{value ? `${value} out of 5. Tap the same star again to clear it.` : 'No rating. This is optional.'}</p>
    </div>
  );
}

/* ---------- Dialog: built on <dialog> so focus and Escape just work ---------- */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      try { d.showModal(); } catch { d.setAttribute('open', ''); }
    } else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby="dlg-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <h2 id="dlg-title" style={{ margin: 0, flex: 1 }}>{title}</h2>
            <button type="button" className="btn" onClick={onClose}>Close</button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

/* ---------- Undo toast ---------- */
interface ToastMsg { text: string; undo?: () => void; id: number }
const ToastCtx = createContext<(text: string, undo?: () => void) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    const id = Date.now();
    setMsg({ text, undo, id });
    // Stays 10 seconds; hovering or focusing it keeps it open.
    timer.current = window.setTimeout(() => setMsg((m) => (m?.id === id ? null : m)), 10000);
  }, []);
  const hold = () => window.clearTimeout(timer.current);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {msg && (
          <div className="toast" onMouseEnter={hold} onFocus={hold}>
            <span className="msg">{msg.text}</span>
            {msg.undo && (
              <button className="btn" onClick={() => { msg.undo!(); setMsg(null); }}>Undo</button>
            )}
            <button className="btn" onClick={() => setMsg(null)}>OK</button>
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}

export function go(hash: string) {
  window.location.hash = hash;
}
