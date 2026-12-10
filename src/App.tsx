import { useEffect, useState } from 'react';
import { Dialog, ToastProvider } from './components/ui';
import ReadingNow from './screens/ReadingNow';
import MyBooks from './screens/MyBooks';
import BookDetail from './screens/BookDetail';
import AddBook from './screens/AddBook';
import Settings from './screens/Settings';
import Help from './screens/Help';

type Route = { name: 'reading' | 'books' | 'add' | 'settings' | 'book' | 'import'; id?: string; sub?: string };

function parse(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h.startsWith('book-')) return { name: 'book', id: h.slice(5) };
  if (h === 'books') return { name: 'books' };
  if (h.startsWith('add')) return { name: 'add', sub: h.slice(4) || undefined };
  if (h === 'settings') return { name: 'settings' };
  if (h === 'import') return { name: 'import' };
  return { name: 'reading' };
}

const NAV = [
  { hash: 'reading', label: 'Reading now', ico: '📖', match: ['reading'] },
  { hash: 'books', label: 'My books', ico: '📚', match: ['books', 'book'] },
  { hash: 'add', label: 'Add a book', ico: '＋', match: ['add'], cls: 'add' },
  { hash: 'settings', label: 'Settings', ico: '⚙', match: ['settings', 'import'] },
];

export default function App() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const on = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
      // Move focus to the new screen's heading for screen-reader users.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  return (
    <ToastProvider>
      <div className="app">
        <header className="topbar">
          <span className="name"><img src="./icon.svg" alt="" />ChapterCat</span>
          <button className="btn" onClick={() => setHelp(true)}>
            <span aria-hidden="true">?</span> Help
          </button>
        </header>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <a
              key={n.hash}
              href={`#${n.hash}`}
              className={n.cls}
              aria-current={n.match.includes(route.name) ? 'page' : undefined}
            >
              <span className="ico" aria-hidden="true">{n.ico}</span>
              {n.label}
            </a>
          ))}
        </nav>
        <main>
          {route.name === 'reading' && <ReadingNow />}
          {route.name === 'books' && <MyBooks />}
          {route.name === 'book' && route.id && <BookDetail id={route.id} />}
          {route.name === 'add' && <AddBook key={route.sub ?? ''} start={route.sub} />}
          {route.name === 'settings' && <Settings />}
          {route.name === 'import' && <Settings importOpen />}
        </main>
        <Dialog open={help} onClose={() => setHelp(false)} title="Help">
          <Help />
        </Dialog>
      </div>
    </ToastProvider>
  );
}
