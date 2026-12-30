import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { addBook, db } from '../../lib/db';
import { today, stampDate } from '../../lib/dates';

window.scrollTo = () => undefined;

beforeEach(async () => {
  await db.books.clear();
  sessionStorage.clear();
  window.location.hash = '#reading';
});
afterEach(cleanup);

it('stamps a book finished from Reading now, and Undo puts everything back', async () => {
  const b = await addBook({ title: 'Gilead', author: 'Marilynne Robinson', status: 'reading', pages: 247, currentPage: 60 });
  const before = await db.books.get(b.id);
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole('button', { name: 'Stamp it finished: Gilead' }));
  expect(screen.getByText(stampDate(today()))).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: '4 stars' }));
  await user.click(screen.getByRole('button', { name: 'Save and move to Finished' }));

  const slip = await screen.findByRole('complementary', { name: 'Date finished' });
  expect(within(slip).getByRole('link', { name: 'Gilead' })).toHaveAttribute('href', `#book-${b.id}`);
  expect(await db.books.get(b.id)).toMatchObject({ status: 'finished', rating: 4, reads: [{ finished: today() }] });

  await user.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(async () => {
    const { updatedAt: _a, ...now } = (await db.books.get(b.id))!;
    const { updatedAt: _b, ...was } = before!;
    expect(now).toEqual(was);
  });
});

it('opens each shelf from its drawer and remembers it', async () => {
  await addBook({ title: 'Middlemarch', author: 'George Eliot', status: 'want' });
  await addBook({ title: 'Rebecca', author: 'Daphne du Maurier', status: 'finished', reads: [{ finished: '2026-12-12' }] });
  const user = userEvent.setup();
  window.location.hash = '#books-want';
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'My books: Want to read' })).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: /Middlemarch/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Rebecca/ })).toBeNull();

  await user.click(within(screen.getByRole('group', { name: 'Show' })).getByRole('button', { name: /Finished/ }));
  expect(await screen.findByRole('link', { name: /Rebecca/ })).toBeInTheDocument();
  expect(window.location.hash).toBe('#books-finished');

  window.location.hash = '#settings';
  await screen.findByRole('heading', { name: 'Settings' });
  window.location.hash = '#books';
  expect(await screen.findByRole('heading', { name: 'My books: Finished' })).toBeInTheDocument();
});
