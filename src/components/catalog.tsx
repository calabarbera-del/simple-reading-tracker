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
