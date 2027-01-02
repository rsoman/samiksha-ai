import { z } from "zod";

const DEFAULT_MIRROR = "https://gutenberg.pglaf.org";

/** A setting written with digits only, within a range, or the stated number when not set. */
function wholeNumberSetting(name: string, minimum: number, maximum: number, unset: number) {
  const error =
    `${name} must be a whole number from ${String(minimum)} to ${String(maximum)}. ` +
    `Change it, or remove it to use ${String(unset)}.`;
  /** Says whether the text is a whole number within the range. */
  const isInRange = (text: string) =>
    /^[0-9]+$/.test(text) && Number(text) >= minimum && Number(text) <= maximum;
  return z.string().refine(isInRange, { error }).transform(Number).default(unset);
}

/** Says whether the text is an https address with a host and nothing that may not be there. */
function isMirrorAddress(text: string): boolean {
  if (!/^https:\/\//i.test(text) || text.includes("?") || text.includes("#")) {
    return false;
  }
  const url = URL.parse(text);
  return url !== null && url.username === "" && url.password === "";
}

/** The address of the copy of Project Gutenberg, kept without any "/" at its end. */
const mirrorSetting = z
  .string()
  .refine(isMirrorAddress, {
    error:
      "GUTENBERG_MIRROR_URL must be an https address with no user name, password, ? or #. " +
      `Change it, or remove it to use ${DEFAULT_MIRROR}.`,
  })
  .transform((text) => {
    const url = new URL(text);
    return (url.origin + url.pathname).replace(/\/+$/, "");
  })
  .default(DEFAULT_MIRROR);

/** The settings the api needs at start-up, read from environment variables and checked before it starts. */
export const settingsSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  GUTENBERG_MAX_BOOK_BYTES: wholeNumberSetting(
    "GUTENBERG_MAX_BOOK_BYTES",
    102_400,
    20_971_520,
    4_194_304,
  ),
  GUTENBERG_REQUEST_TIMEOUT_SECONDS: wholeNumberSetting(
    "GUTENBERG_REQUEST_TIMEOUT_SECONDS",
    5,
    120,
    30,
  ),
  GUTENBERG_MIRROR_URL: mirrorSetting,
});

/** The checked settings, as the rest of the api sees them. */
export type Settings = z.infer<typeof settingsSchema>;
