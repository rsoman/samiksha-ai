import { describe, expect, it } from "vitest";
import { checkLink, expectRefusal } from "./helpers/book-link.js";

const LINK = "https://www.gutenberg.org/ebooks/1342";

describe("length of a book link", () => {
  // Each of these emoji is one character, although JavaScript stores it as two units.
  const longest = `${LINK}?` + "\u{1F600}".repeat(2048 - LINK.length - 1);

  it("accepts 2,048 characters, counting an emoji as one", () => {
    expect(checkLink(longest)).toEqual({ bookId: 1342 });
  });

  it("refuses one character more", () => {
    expectRefusal(checkLink(`${longest}a`));
  });
});

describe("hidden characters", () => {
  it.each([
    ["a space inside the book number", "https://www.gutenberg.org/ebooks/13 42"],
    ["a variation selector in the site name", "https://www.guten\uFE0Fberg.org/ebooks/1342"],
    ["a space before #", `${LINK} #bibrec`],
    ["a vertical tab before the link", `\v${LINK}`],
    ["a zero-width space at the very end", `${LINK}?x\u200B`],
    ["a null character at the very end", `${LINK}?x\0`],
  ])("refuses a link with %s", (_fault, linkText) => {
    expectRefusal(checkLink(linkText));
  });

  it.each([
    ["a space after ?", `${LINK}? x`],
    ["an emoji as the last character", `${LINK}?x=\u{1F600}`],
  ])("ignores %s", (_extra, linkText) => {
    expect(checkLink(linkText)).toEqual({ bookId: 1342 });
  });
});

describe("spellings that are read as a web browser reads them", () => {
  it.each([
    ["backslashes in the path", "https://www.gutenberg.org\\ebooks\\1342"],
    ["extra slashes after https:", "https:////www.gutenberg.org/ebooks/1342"],
    ["full-width letters in the site name", "https://\uFF57\uFF57\uFF57.gutenberg.org/ebooks/1342"],
    ["a percent-encoded letter in the site name", "https://www.%67utenberg.org/ebooks/1342"],
    ["a percent-encoded soft hyphen", "https://www.guten%C2%ADberg.org/ebooks/1342"],
    ["/a/../ in the path", "https://www.gutenberg.org/a/../ebooks/1342"],
    ["a bare @ before the site", "https://@www.gutenberg.org/ebooks/1342"],
  ])("accepts %s", (_spelling, linkText) => {
    expect(checkLink(linkText)).toEqual({ bookId: 1342 });
  });

  it.each([
    ["a percent-encoded digit", "https://www.gutenberg.org/ebooks/%31342"],
    ["a percent-encoded line break", "https://www.gutenberg.org/ebooks/13%0A42"],
  ])("refuses %s in the book number", (_fault, linkText) => {
    expectRefusal(checkLink(linkText));
  });
});

describe("what a refusal holds", () => {
  it("holds nothing of the reader's text", () => {
    const { error } = checkLink("https://someone:secret@www.gutenberg.org/ebooks/1342");

    expectRefusal({ error });
    const refusal = error as Error;
    const held = Object.getOwnPropertyNames(refusal).map((name) =>
      String(Reflect.get(refusal, name)),
    );
    expect(held.join("\n")).not.toContain("secret");
  });
});
