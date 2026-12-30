# ChapterCat

A calm, private home for the books you own and the books you read. Add a
book by scanning its barcode, log your page in one tap, and bring your whole
history over from Goodreads or The StoryGraph in one file.

Made for readers who want large type, big buttons and plain words, and who
would rather their reading list stayed on their own device.

## What it does (first version)

- **Add a book** three ways: scan the barcode with the camera, type the title
  or author, or type the ISBN (checked digit by digit as you type). If a book
  can't be found, add it yourself with just a title.
- **Four shelves**: Want to read, Reading now, Finished, Set aside. Plus your
  own collections ("Book club", "Signed copies").
- **Reading now** home screen with one big **Update my page** button per book,
  +10/+1 page buttons, a percent mode for books without page numbers, and a
  **Stamp it finished** button, a gentle "Did you finish?" with an optional 5-star rating and private note.
- **Card catalog look**: each shelf is a drawer, each book an index card, and
  Settings and Help are Charlie's paw prints. A date slip shows the latest books finished.
- **Bring my books over** from Goodreads, The StoryGraph or any spreadsheet
  with a Title column. The format is recognised automatically; you see a
  plain-words preview before anything is added; importing the same file
  twice adds nothing; nothing you've edited is replaced.
- **Save a copy** as a Goodreads-compatible spreadsheet or a full copy that
  restores everything here.
- **Undo** instead of "Are you sure?" for everyday actions.
- Paper, Night and Maximum contrast colour themes; three text sizes; works
  offline after the first visit; can be added to a phone's home screen.

## Privacy

- Your books are stored only in your browser (IndexedDB). There is no
  server, no account, no ads and no analytics.
- To find details and covers, the ISBN or search words are sent to
  [Open Library](https://openlibrary.org), a non-profit catalog. Nothing
  about the reader is sent.
- Barcode scanning happens on the device; the camera picture is never uploaded.

## Accessibility

- Atkinson Hyperlegible font (bundled, not loaded from Google), 20px base text.
- Every text colour pair meets 7:1 contrast and every border/focus ring
  meets 4.5:1 in all three themes. This is checked by an automated test
  (`src/lib/__tests__/contrast.test.ts`).
- Buttons are at least 48px tall, main actions 56px; every icon has a word.
- No swipe-only or drag-only actions, no time limits, reduced-motion respected.

## Developing

```sh
npm install
npm run dev      # local preview at http://localhost:5173
npm test         # importer, ISBN, export, contrast and screen tests
npm run build    # static site in dist/
```

Built with React, TypeScript and Vite. All asset paths are relative, so the
same build runs on any static host and can later be wrapped as an iPhone and
iPad app (for example with Capacitor) without a rewrite.

Every change to `main` is tested and published to GitHub Pages by
`.github/workflows/site.yml`.

## Not in this version yet

Physical locations (room › bookcase › shelf), loans, shelf-sweep batch
scanning, LibraryThing import, encrypted sync between devices, and the
native iPhone/iPad app. See the roadmap for the plan.
