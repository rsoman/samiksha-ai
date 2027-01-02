const MAXIMUM_LENGTH = 2048;
const BLANKS_AT_THE_ENDS = /^[ \t\n\r]+|[ \t\n\r]+$/g;
// A character a reader cannot see: a space of any kind, a control or format
// character, or one that is drawn as nothing.
const HIDDEN_CHARACTER = /[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}]/u;
// A whole emoji at the end of the text. Some emoji, such as a red heart or a flag, end in a part
// that is drawn as nothing on its own. Built from text, because the type check's language level
// does not allow the "v" flag in a written pattern.
const EMOJI_AT_THE_END = new RegExp("\\p{RGI_Emoji}$", "v");
// The address part of a link ends at the first ? or #.
const END_OF_ADDRESS_PART = /[?#]/;
const WEB_ADDRESS_START = /^https?:\/\//i;
const SUPPORTED_SITES: ReadonlySet<string> = new Set(["gutenberg.org", "www.gutenberg.org"]);
// A book number is 1 to 9 digits and does not start with 0. In the second pattern, \1 means
// "the same number again".
const BOOK_PATHS: readonly RegExp[] = [
  /^\/ebooks\/([1-9][0-9]{0,8})(?:\/|\.txt\.utf-8)?$/,
  /^\/cache\/epub\/([1-9][0-9]{0,8})\/pg\1(?:\.txt|-images\.html)$/,
];

/** The one refusal of a link that is not a supported Project Gutenberg book link. */
export class UnsupportedBookLinkError extends Error {
  override readonly name = "UnsupportedBookLinkError";
  readonly code = "invalid-url";
  readonly retryable = false;

  /** Builds the refusal. It takes nothing, so it holds nothing the reader typed. */
  constructor() {
    super(
      "This is not a supported Project Gutenberg book link. " +
        "Use a link such as https://www.gutenberg.org/ebooks/1342.",
    );
  }
}

/** Says whether a space or an unseen character sits in the address part or at the very end. */
function hasHiddenCharacter(text: string): boolean {
  const addressPart = text.split(END_OF_ADDRESS_PART, 1)[0] ?? "";
  const lastCharacter = Array.from(text).at(-1) ?? "";
  const endsUnseen = HIDDEN_CHARACTER.test(lastCharacter) && !EMOJI_AT_THE_END.test(text);
  return HIDDEN_CHARACTER.test(addressPart) || endsUnseen;
}

/** Reads a reader's text as a web address, or returns null if it may not be read as one. */
function readAddress(linkText: string): URL | null {
  if (Array.from(linkText).length > MAXIMUM_LENGTH) {
    return null;
  }
  const text = linkText.replace(BLANKS_AT_THE_ENDS, "");
  // Both checks come before reading the address, because the reader repairs such text.
  if (hasHiddenCharacter(text) || !WEB_ADDRESS_START.test(text)) {
    return null;
  }
  return URL.parse(text);
}

/** Says whether the address is a supported site with no user name, password or unusual port. */
function isPlainSupportedSite(address: URL): boolean {
  const hasExtras = address.username !== "" || address.password !== "" || address.port !== "";
  return !hasExtras && SUPPORTED_SITES.has(address.hostname);
}

/** Returns the book number in a path of one of the supported forms. */
function findBookNumber(path: string): string | undefined {
  for (const pattern of BOOK_PATHS) {
    const bookNumber = pattern.exec(path)?.[1];
    if (bookNumber !== undefined) {
      return bookNumber;
    }
  }
  return undefined;
}

/** Returns the book id a reader's link means, or throws the refusal. */
export function readBookId(linkText: string): number {
  const address = readAddress(linkText);
  if (address === null || !isPlainSupportedSite(address)) {
    throw new UnsupportedBookLinkError();
  }
  const bookNumber = findBookNumber(address.pathname);
  if (bookNumber === undefined) {
    throw new UnsupportedBookLinkError();
  }
  return Number(bookNumber);
}
