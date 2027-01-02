import dns from "node:dns";
import net from "node:net";
import { After, Given, Then, When, type QuickPickleWorld } from "quickpickle";
import { expect, vi } from "vitest";
import { checkLink, expectRefusal, type LinkAnswer } from "../helpers/book-link.js";

/** What one scenario remembers: the link check's answer and any network requests it saw. */
interface BookLinkWorld extends QuickPickleWorld {
  linkAnswer?: LinkAnswer;
  networkRequests?: string[];
}

/** The characters a feature file cannot show, by the name it writes them with. */
const NAMED_CHARACTERS: Readonly<Record<string, string>> = {
  "{space}": " ",
  "{tab}": "\t",
  "{LF}": "\n",
  "{CR}": "\r",
  "{NBSP}": "\u00A0",
  "{SHY}": "\u00AD",
};

/** Replaces names such as {tab} with the character they stand for. */
function withNamedCharacters(text: string): string {
  return text.replace(/\{\w+\}/g, (name) => NAMED_CHARACTERS[name] ?? name);
}

/** Returns the link check's answer, or fails the step when no link has been given yet. */
function answerOf(world: BookLinkWorld): LinkAnswer {
  if (world.linkAnswer === undefined) {
    throw new Error("No link was given: add a step that gives one to the link check first.");
  }
  return world.linkAnswer;
}

After(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  return Promise.resolve();
});

Given("every network request fails the test", (world: BookLinkWorld) => {
  const requests: string[] = [];
  world.networkRequests = requests;
  /** Records one attempted request and stops it. */
  const refuseRequest = (kind: string): never => {
    requests.push(kind);
    throw new Error(`A network request was attempted: ${kind}`);
  };
  vi.stubGlobal("fetch", () => refuseRequest("fetch"));
  vi.spyOn(net.Socket.prototype, "connect").mockImplementation(() => refuseRequest("connect"));
  vi.spyOn(dns, "lookup").mockImplementation(() => refuseRequest("lookup"));
});

When("the link check is given {string}", (world: BookLinkWorld, linkText: string) => {
  world.linkAnswer = checkLink(withNamedCharacters(linkText));
});

When(
  "the link check is given {string} padded with {string} to {int} characters",
  (world: BookLinkWorld, linkText: string, padding: string, length: number) => {
    world.linkAnswer = checkLink(linkText.padEnd(length, withNamedCharacters(padding)));
  },
);

Then("the link check answers book id {int}", (world: BookLinkWorld, bookId: number) => {
  expect(answerOf(world)).toEqual({ bookId });
});

Then("the link is refused", (world: BookLinkWorld) => {
  expectRefusal(answerOf(world));
});

Then("the refusal has the code {string}", (world: BookLinkWorld, code: string) => {
  expect(answerOf(world).error).toMatchObject({ code });
});

Then("the refusal is marked as not worth retrying", (world: BookLinkWorld) => {
  expect(answerOf(world).error).toMatchObject({ retryable: false });
});

Then("the refusal says {string}", (world: BookLinkWorld, message: string) => {
  expect(answerOf(world).error).toMatchObject({ message });
});

Then("no network request was attempted", (world: BookLinkWorld) => {
  expect(world.networkRequests).toEqual([]);
});
