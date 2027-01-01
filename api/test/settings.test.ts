import { describe, expect, it } from "vitest";
import { settingsSchema } from "../src/config/settings.js";

describe("api settings", () => {
  it("uses port 3000 when no port is set", () => {
    expect(settingsSchema.parse({}).PORT).toBe(3000);
  });

  it("reads the port from text, as environment variables are text", () => {
    expect(settingsSchema.parse({ PORT: "8080" }).PORT).toBe(8080);
  });

  it("refuses a port that is not a number, so the api does not start", () => {
    expect(settingsSchema.safeParse({ PORT: "abc" }).success).toBe(false);
  });
});
