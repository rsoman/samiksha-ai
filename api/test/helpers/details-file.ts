/** What to put in a made-up details file. Anything left out takes the value of book 1342. */
export interface DetailsParts {
  readonly id?: number;
  readonly title?: string | null;
  readonly rights?: string | null;
  readonly creators?: string;
  readonly extra?: string;
}

/** A creator whose person is written inside it. */
export function creator(name: string, about = "2009/agents/68"): string {
  return (
    `<dcterms:creator><pgterms:agent rdf:about="${about}">` +
    `<pgterms:name>${name}</pgterms:name></pgterms:agent></dcterms:creator>`
  );
}

/** A creator that only points to a person written elsewhere in the file. */
export function creatorReference(about: string): string {
  return `<dcterms:creator rdf:resource="${about}"/>`;
}

/** A helper of the book, such as a translator, who is not its author. */
export function translator(name: string): string {
  return (
    `<marcrel:trl><pgterms:agent rdf:about="2009/agents/900">` +
    `<pgterms:name>${name}</pgterms:name></pgterms:agent></marcrel:trl>`
  );
}

/** Writes a details file in Gutenberg's format. */
export function detailsFile(parts: DetailsParts = {}): string {
  const id = parts.id ?? 1342;
  const title = parts.title === undefined ? "Pride and Prejudice" : parts.title;
  const rights = parts.rights === undefined ? "Public domain in the USA." : parts.rights;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"',
    ' xmlns:dcterms="http://purl.org/dc/terms/"',
    ' xmlns:pgterms="http://www.gutenberg.org/2009/pgterms/"',
    ' xmlns:marcrel="http://id.loc.gov/vocabulary/relators/">',
    `<pgterms:ebook rdf:about="ebooks/${String(id)}">`,
    rights === null ? "" : `<dcterms:rights>${rights}</dcterms:rights>`,
    title === null ? "" : `<dcterms:title>${title}</dcterms:title>`,
    parts.creators ?? creator("Austen, Jane"),
    "</pgterms:ebook>",
    parts.extra ?? "",
    "</rdf:RDF>",
  ].join("\n");
}

/** The 1342 details file filled with a comment until it is exactly the given number of bytes. */
export function paddedDetailsFile(bytes: number): string {
  const marker = "<!---->";
  const unpadded = detailsFile({ extra: marker });
  const filling = "a".repeat(bytes - Buffer.byteLength(unpadded));
  return unpadded.replace(marker, `<!--${filling}-->`);
}

/** A details file whose one long name is written once and pointed to many times. */
export function repeatedAuthorDetailsFile(nameLength: number, times: number): string {
  const name = "n".repeat(nameLength);
  return detailsFile({
    creators: creatorReference("a").repeat(times),
    extra: `<pgterms:agent rdf:about="a"><pgterms:name>${name}</pgterms:name></pgterms:agent>`,
  });
}
