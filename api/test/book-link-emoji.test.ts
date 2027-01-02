import { describe, expect, it } from "vitest";
import { checkLink, expectRefusal } from "./helpers/book-link.js";

const LINK = "https://www.gutenberg.org/ebooks/1342";

describe("a link whose extra text ends in an emoji", () => {
  // Each of these emoji ends in a part that is drawn as nothing on its own.
  it.each([
    ["a red heart after #", `${LINK}#\u2764\uFE0F`],
    [
      "a flag of England after ?",
      `${LINK}?x=\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}`,
    ],
  ])("is accepted: %s", (_ending, linkText) => {
    expect(checkLink(linkText)).toEqual({ bookId: 1342 });
  });

  it.each([
    ["a variation selector after a letter", `${LINK}?x=a\uFE0F`],
    ["a joiner after an emoji", `${LINK}?x=\u{1F600}\u200D`],
    ["a zero-width space after an emoji", `${LINK}?x=\u{1F600}\u200B`],
  ])(
    "is still refused when the unseen character is no part of an emoji: %s",
    (_ending, linkText) => {
      expectRefusal(checkLink(linkText));
    },
  );
});
