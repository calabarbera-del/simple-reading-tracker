import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { finishedDates } from '../lib/progress';
import { stampDate } from '../lib/dates';
import { STATUS_ORDER } from '../lib/types';
import type { Shelf } from '../lib/shelf';

/* The pieces that make the app look like a library card catalog. */

/** The front of a drawer: a label in a brass frame, and a pull. Put it inside a link or button with class "drawer". */
export function DrawerFront({ label, count }: { label: ReactNode; count?: number }) {
  return (
    <>
      <span className="plate">
        <span>{label}</span>
        {count != null && <span className="count">{count.toLocaleString()}</span>}
      </span>
      <span className="pull" aria-hidden="true" />
    </>
  );
}

/** A closed book with a plus on its cover: Add a book. */
export function BookPlus() {
  return (
    <svg className="book-plus" viewBox="0 0 56 64" aria-hidden="true">
      <path className="pages" d="M11 47H52V60H11A6.5 6.5 0 0 1 11 47Z" />
      <path className="edges" d="M12 51.5H52M12 55.5H52" />
      <path className="cloth" d="M10 2H50A3 3 0 0 1 53 5V47H11A6.5 6.5 0 0 0 11 60H53V63H10A8 8 0 0 1 2 55V10A8 8 0 0 1 10 2Z" />
      <path className="hinge" d="M11 3V46" />
      <path className="plus" d="M32 13V37M20 25H44" />
    </svg>
  );
}

/** One of Charlie's paw prints, with a small sign in the middle of the pad. */
export function Paw({ sign }: { sign: 'settings' | 'help' }) {
  return (
    <svg className="paw" viewBox="0 0 64 62" aria-hidden="true">
      <ellipse cx="9" cy="26" rx="6.5" ry="9" transform="rotate(-22 9 26)" />
      <ellipse cx="23" cy="11.5" rx="7" ry="10" transform="rotate(-6 23 11.5)" />
      <ellipse cx="41" cy="11.5" rx="7" ry="10" transform="rotate(6 41 11.5)" />
      <ellipse cx="55" cy="26" rx="6.5" ry="9" transform="rotate(22 55 26)" />
      <path d="M32 24C44 24 54 38 54 48C54 57 46 61 39 59.500C34 58.500 30 58.500 25 59.500C18 61 10 57 10 48C10 38 20 24 32 24Z" />
      {sign === 'settings' ? (
        <g className="sign">
          <circle cx="32" cy="43" r="6" />
          <path d="M32 37V32.500M32 49V53.500M26 43H21.500M38 43H42.500M27.800 38.800L24.600 35.600M36.200 47.200L39.400 50.400M27.800 47.200L24.600 50.400M36.200 38.800L39.400 35.600" />
        </g>
      ) : (
        <path className="sign" d="M26.500 38.500A5.500 5.500 0 1 1 34.500 43.200C32.500 44.400 32 45.300 32 47.300M32 52.800V53" />
      )}
    </svg>
  );
}

/** A card behind a divider tab, like the ones between sections of a drawer. */
export function TabCard({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="tab-card">
      <h2>{title}</h2>
      <div className="card">{children}</div>
    </section>
  );
}

export function Stamp({ date }: { date: string }) {
  return <span className="stamp">{stampDate(date)}</span>;
}

/** The date-due slip from the back of a library book, showing the latest books finished. */
export function DateSlip() {
  const rows = useLiveQuery(async () => finishedDates(await db.books.toArray()).slice(0, 5), []);
  if (!rows?.length) return null;
  return (
    <aside className="card slip" aria-labelledby="slip-title">
      <h2 id="slip-title">Date finished</h2>
      <ul>
        {rows.map((r) => (
          <li key={`${r.id} ${r.date}`}>
            <Stamp date={r.date} />
            <a href={`#book-${r.id}`}>{r.title}</a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** How many books are in each drawer. */
export function useShelfCounts(): Record<Shelf, number> | undefined {
  return useLiveQuery(async () => {
    const [all, ...each] = await Promise.all([
      db.books.count(),
      ...STATUS_ORDER.map((s) => db.books.where('status').equals(s).count()),
    ]);
    const counts = { all } as Record<Shelf, number>;
    STATUS_ORDER.forEach((s, i) => { counts[s] = each[i]; });
    return counts;
  }, []);
}
