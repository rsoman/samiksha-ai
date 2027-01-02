/** What the details file says about one book. */
export interface BookDetails {
  readonly title: string;
  readonly author: string;
  readonly rights: readonly string[];
}

/** One fetched book: its text and what is needed to attribute it. */
export interface Book {
  readonly id: number;
  readonly title: string;
  readonly author: string;
  readonly pageUrl: string;
  readonly text: string;
}
