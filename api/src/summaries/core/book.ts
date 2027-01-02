import { z } from "zod";

const PUBLIC_DOMAIN_RIGHTS = "Public domain in the USA.";

/** What the details file says about one book. */
export const bookDetailsSchema = z.object({
  title: z.string(),
  author: z.string(),
  rights: z.array(z.string()).readonly(),
});

/** The checked details of one book. */
export type BookDetails = Readonly<z.infer<typeof bookDetailsSchema>>;

/** One fetched book: its text and what is needed to attribute it. */
export interface Book {
  readonly id: number;
  readonly title: string;
  readonly author: string;
  readonly pageUrl: string;
  readonly text: string;
}

/** Says whether the book is stated to be free to use in the USA. */
export function isPublicDomain(details: BookDetails): boolean {
  return details.rights.includes(PUBLIC_DOMAIN_RIGHTS);
}

/** Gives the address of the book's own page, which readers are shown. */
export function bookPageUrl(bookId: number): string {
  return `https://www.gutenberg.org/ebooks/${String(bookId)}`;
}
