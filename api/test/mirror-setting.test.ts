import { describe, expect, it } from "vitest";
import { settingsSchema } from "../src/config/settings.js";

describe("mirror addresses that must be accepted or refused", () => {
  it.each([
    ["https://gutenberg.pglaf.org/", "https://gutenberg.pglaf.org"],
    ["HTTPS://Mirror.Example.org:8443/a/b//", "https://mirror.example.org:8443/a/b"],
    ["https://[2606:4700::1111]", "https://[2606:4700::1111]"],
    ["https://93.184.216.34", "https://93.184.216.34"],
  ])("accepts %s", (text, kept) => {
    const settings = settingsSchema.parse({ GUTENBERG_MIRROR_URL: text });
    expect(settings.GUTENBERG_MIRROR_URL).toBe(kept);
  });

  it.each(["https://mirror.example.org:99999", "ftp://mirror.example.org"])(
    "refuses %s",
    (text) => {
      expect(settingsSchema.safeParse({ GUTENBERG_MIRROR_URL: text }).success).toBe(false);
    },
  );
});
