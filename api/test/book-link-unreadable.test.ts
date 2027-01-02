import { describe, it } from "vitest";
import { checkLink, expectRefusal } from "./helpers/book-link.js";

describe("text the address reader cannot read", () => {
  it.each([
    ["no site", "https://"],
    ["an unclosed bracket in the site", "https://[www.gutenberg.org/ebooks/1342"],
    ["a port that is not a number", "https://www.gutenberg.org:abc/ebooks/1342"],
  ])("gets the one refusal: %s", (_fault, linkText) => {
    expectRefusal(checkLink(linkText));
  });
});
