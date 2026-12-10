// ISBN helpers: clean, validate check digits, convert between ISBN-10 and ISBN-13.

/** Strip everything except digits and X, and the ="..." wrapper Goodreads adds. */
export function cleanIsbn(raw: string | null | undefined): string {
  if (!raw) return '';
  return String(raw).replace(/^="?|"$/g, '').replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidIsbn10(s: string): boolean {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const v = s[i] === 'X' ? 10 : Number(s[i]);
    sum += v * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(s: string): boolean {
  if (!/^\d{13}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  return sum % 10 === 0;
}

export function isbn10to13(s: string): string {
  const core = '978' + s.slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  return core + ((10 - (sum % 10)) % 10);
}

export function isbn13to10(s: string): string | null {
  if (!s.startsWith('978')) return null;
  const core = s.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
  const check = (11 - (sum % 11)) % 11;
  return core + (check === 10 ? 'X' : String(check));
}

/** Returns a valid ISBN-13 for any valid ISBN-10/13 input, else null. */
export function toIsbn13(raw: string | null | undefined): string | null {
  const s = cleanIsbn(raw);
  if (s.length === 13 && isValidIsbn13(s) && (s.startsWith('978') || s.startsWith('979'))) return s;
  if (s.length === 10 && isValidIsbn10(s)) return isbn10to13(s);
  return null;
}

/**
 * Explains, in plain words, what is wrong with a number typed so far.
 * Returns null when the number is a valid ISBN.
 */
export function isbnProblem(raw: string): string | null {
  const s = cleanIsbn(raw);
  if (s.length === 0) return 'Type the 10 or 13 digit number under the barcode.';
  if (s.length < 10) return `${s.length} digits so far. An ISBN has 10 or 13.`;
  if (s.length === 10) return isValidIsbn10(s) ? null : 'One of the digits looks wrong. Please check the number.';
  if (s.length < 13) return `${s.length} digits so far. An ISBN has 10 or 13.`;
  if (s.length === 13) {
    if (!s.startsWith('978') && !s.startsWith('979')) return 'Book numbers start with 978 or 979.';
    return isValidIsbn13(s) ? null : 'One of the digits looks wrong. Please check the number.';
  }
  return 'That is too many digits. An ISBN has 10 or 13.';
}
