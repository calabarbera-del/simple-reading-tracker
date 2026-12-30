import { useEffect, useState } from 'react';
import { Dialog, ToastProvider } from './components/ui';
import { BookPlus, DrawerFront, Paw, useShelfCounts } from './components/catalog';
import { isShelf, loadShelf, saveShelf, type Shelf } from './lib/shelf';
import { STATUS_LABEL } from './lib/types';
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
  if (h.startsWith('books-')) return { name: 'books', sub: h.slice(6) };
  if (h.startsWith('add')) return { name: 'add', sub: h.slice(4) || undefined };
  if (h === 'settings') return { name: 'settings' };
  if (h === 'import') return { name: 'import' };
  return { name: 'reading' };
}

/** The open shelf comes from the address (#books-finished), or the last one used. */
function shelfFor(r: Route): Shelf {
  return isShelf(r.sub) ? r.sub : loadShelf();
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  const [shelf, setShelfState] = useState<Shelf>(() => shelfFor(parse(window.location.hash)));
  const [help, setHelp] = useState(false);
  const counts = useShelfCounts();

  useEffect(() => {
    const on = () => {
      const r = parse(window.location.hash);
      setRoute(r);
      if (r.name === 'books') { const s = shelfFor(r); setShelfState(s); saveShelf(s); }
      window.scrollTo(0, 0);
      // Move focus to the new screen's heading for screen-reader users.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Opening another drawer inside My books keeps the place on the page and
  // doesn't add a step for the Back button.
  const openShelf = (s: Shelf) => {
    setShelfState(s);
    saveShelf(s);
    window.history.replaceState(null, '', `#books-${s}`);
  };

  const inBooks = route.name === 'books' || route.name === 'book';
  // `on` is where the drawer shows: phones have two, wider screens have one for each shelf.
  const drawer = (hash: string, label: string, current: boolean, on: '' | 'wide-only' | 'phone-only' = '', count?: number) => (
    <a key={hash} href={`#${hash}`} className={`drawer ${on}`} aria-current={current ? 'page' : undefined}>
      <DrawerFront label={label} count={count} />
    </a>
  );

  return (
    <ToastProvider>
      <div className="app">
        <header className="topbar">
          <img className="badge phone-only" src="./icon.svg" alt="" />
          <div className="name">
            ChapterCat
            <span className="tagline wide-only">My card catalog</span>
          </div>
          <button type="button" className="extra phone-only" onClick={() => setHelp(true)}>
            <Paw sign="help" /> <span>Help</span>
          </button>
          <img className="peek wide-only" src="./charlie-peek.svg" alt="" />
        </header>
        <nav className="nav" aria-label="Main">
          {/* The drawers hold books, and only books. */}
          <div className="cabinet drawers">
            {drawer('reading', 'Reading now', route.name === 'reading', '', counts?.reading)}
            {drawer('books', 'My books', inBooks, 'phone-only')}
            {drawer('books-want', STATUS_LABEL.want, inBooks && shelf === 'want', 'wide-only', counts?.want)}
            {drawer('books-finished', STATUS_LABEL.finished, inBooks && shelf === 'finished', 'wide-only', counts?.finished)}
            {drawer('books-setaside', STATUS_LABEL.setaside, inBooks && shelf === 'setaside', 'wide-only', counts?.setaside)}
            {drawer('books-all', 'All my books', inBooks && (shelf === 'all' || shelf === 'reading'), 'wide-only', counts?.all)}
          </div>
          <div className="extras">
            <a href="#add" className="extra add" aria-current={route.name === 'add' ? 'page' : undefined}>
              <BookPlus /> <span>Add a book</span>
            </a>
            <a href="#settings" className="extra" aria-current={route.name === 'settings' || route.name === 'import' ? 'page' : undefined}>
              <Paw sign="settings" /> <span>Settings</span>
            </a>
            <button type="button" className="extra wide-only" onClick={() => setHelp(true)}>
              <Paw sign="help" /> <span>Help</span>
            </button>
          </div>
        </nav>
        <main>
          {route.name === 'reading' && <ReadingNow />}
          {route.name === 'books' && <MyBooks shelf={shelf} onShelf={openShelf} />}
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
