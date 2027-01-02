import { SaxesParser, type SaxesAttributeNS, type SaxesTagNS } from "saxes";
import { bookDetailsSchema, type BookDetails } from "../core/book.js";

const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const DCTERMS = "http://purl.org/dc/terms/";
const PGTERMS = "http://www.gutenberg.org/2009/pgterms/";
// The reader's work grows fast with the depth, so a file nested deeper than this is refused.
const MAXIMUM_DEPTH = 64;
const MAXIMUM_AUTHOR_CHARACTERS = 10_000;

/** One element of the file, with its own text and the elements inside it. */
interface XmlElement {
  readonly namespace: string;
  readonly name: string;
  readonly attributes: readonly SaxesAttributeNS[];
  readonly children: XmlElement[];
  text: string;
}

/** The file as read: its outermost element, and each person's name by the person's address. */
interface XmlDocument {
  readonly root: XmlElement | undefined;
  readonly agentNames: ReadonlyMap<string, string>;
}

/** Gives the elements of one kind directly inside an element. */
function childrenOf(element: XmlElement, namespace: string, name: string): XmlElement[] {
  return element.children.filter((child) => child.namespace === namespace && child.name === name);
}

/** Gives the value of one of the element's RDF attributes. */
function rdfAttribute(element: XmlElement, name: string): string | undefined {
  const found = element.attributes.find((item) => item.uri === RDF && item.local === name);
  return found?.value;
}

/** Gives the name written inside a person's element, or an empty text. */
function nameOf(agent: XmlElement): string {
  return childrenOf(agent, PGTERMS, "name")[0]?.text ?? "";
}

/** Remembers a person's name by address. The first person with an address wins. */
function rememberAgent(element: XmlElement, agentNames: Map<string, string>): void {
  if (element.namespace !== PGTERMS || element.name !== "agent") {
    return;
  }
  const address = rdfAttribute(element, "about");
  if (address !== undefined && !agentNames.has(address)) {
    agentNames.set(address, nameOf(element));
  }
}

/** Reads the whole file into elements. Throws when it is broken or nested too deeply. */
function parseXml(xml: string): XmlDocument {
  const parser = new SaxesParser({ xmlns: true });
  const open: XmlElement[] = [];
  const agentNames = new Map<string, string>();
  let root: XmlElement | undefined;

  /** Adds text to the element being read. */
  const addText = (text: string) => {
    const element = open.at(-1);
    if (element !== undefined) {
      element.text += text;
    }
  };
  parser.on("opentag", (tag: SaxesTagNS) => {
    if (open.length === MAXIMUM_DEPTH) {
      throw new Error("nested too deeply");
    }
    const attributes = Object.values(tag.attributes);
    const element = { namespace: tag.uri, name: tag.local, attributes, children: [], text: "" };
    open.at(-1)?.children.push(element);
    root ??= element;
    open.push(element);
  });
  parser.on("text", addText);
  parser.on("cdata", addText);
  parser.on("closetag", () => {
    const element = open.pop();
    if (element !== undefined) {
      rememberAgent(element, agentNames);
    }
  });
  parser.write(xml).close();
  return { root, agentNames };
}

/** Gives the parsed file, or null when it is not UTF-8 or cannot be read. */
function readXml(bytes: Uint8Array): XmlDocument | null {
  try {
    return parseXml(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

/** Gives the one book the file describes, only if it is the book asked for. */
function findEbook(root: XmlElement | undefined, bookId: number): XmlElement | null {
  if (root?.namespace !== RDF || root.name !== "RDF") {
    return null;
  }
  const [ebook, another] = childrenOf(root, PGTERMS, "ebook");
  if (ebook === undefined || another !== undefined) {
    return null;
  }
  return rdfAttribute(ebook, "about") === `ebooks/${String(bookId)}` ? ebook : null;
}

/** Joins the author names in file order, or gives null when the line would be too long. */
function authorLine(ebook: XmlElement, agentNames: ReadonlyMap<string, string>): string | null {
  const names: string[] = [];
  let length = 0;
  for (const creator of childrenOf(ebook, DCTERMS, "creator")) {
    const agent = childrenOf(creator, PGTERMS, "agent")[0];
    const reference = rdfAttribute(creator, "resource") ?? "";
    const name = agent === undefined ? agentNames.get(reference) : nameOf(agent);
    if (!name) {
      continue;
    }
    // Counted before joining, so a file that repeats one name cannot build a huge line.
    length += name.length + (names.length > 0 ? "; ".length : 0);
    if (length > MAXIMUM_AUTHOR_CHARACTERS) {
      return null;
    }
    names.push(name);
  }
  return names.join("; ");
}

/** Reads a details file, or gives null when it cannot be used. */
export function readDetailsFile(bytes: Uint8Array, bookId: number): BookDetails | null {
  const document = readXml(bytes);
  if (document === null) {
    return null;
  }
  const ebook = findEbook(document.root, bookId);
  if (ebook === null) {
    return null;
  }
  const author = authorLine(ebook, document.agentNames);
  if (author === null) {
    return null;
  }
  const title = childrenOf(ebook, DCTERMS, "title")[0]?.text ?? "";
  const rights = childrenOf(ebook, DCTERMS, "rights").map((element) => element.text);
  return bookDetailsSchema.parse({ title, author, rights });
}
