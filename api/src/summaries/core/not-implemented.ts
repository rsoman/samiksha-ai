/** Marks a part that is declared but not built yet. */
export class NotImplementedError extends Error {
  override readonly name = "NotImplementedError";
}
