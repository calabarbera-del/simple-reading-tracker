export default function Help() {
  return (
    <div>
      <details open>
        <summary>How do I add a book?</summary>
        <p>Press <strong>Add a book</strong>, the book with a plus on it. You can scan the barcode on the back cover, type the title or author, or type the ISBN number printed under the barcode.</p>
      </details>
      <details>
        <summary>How do I record my page?</summary>
        <p>Open <strong>Reading now</strong> and press <strong>Update my page</strong> under the book. Type the page you are on and press <strong>Save</strong>. When you finish the book, press <strong>Stamp it finished</strong>.</p>
      </details>
      <details>
        <summary>How do I bring my books from Goodreads?</summary>
        <p>Go to <strong>Settings</strong> and press <strong>Bring my books over</strong>. The steps show you where to find the file on Goodreads or The StoryGraph.</p>
      </details>
      <details>
        <summary>Where are my books kept?</summary>
        <p>Only on this device, in this web browser. Nothing is sent to us. When you add a book, its number or title is looked up in the free Open Library catalog to find the cover and details.</p>
        <p>To keep a safe copy, go to <strong>Settings</strong> and press <strong>Save a copy of my books</strong> now and then.</p>
      </details>
      <details>
        <summary>I removed a book by mistake</summary>
        <p>Press <strong>Undo</strong> in the message at the bottom of the screen. If it has gone, add the book again.</p>
      </details>
      <details>
        <summary>The words are too small or too faint</summary>
        <p>Go to <strong>Settings</strong> and choose a larger text size, or the <strong>Maximum contrast</strong> colours.</p>
      </details>
    </div>
  );
}
