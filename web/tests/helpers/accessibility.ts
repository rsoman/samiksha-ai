import axe from "axe-core";

/** Checks the shown page for accessibility problems and returns the names of the rules it breaks. */
export async function findAccessibilityProblems(page: Element): Promise<string[]> {
  const result = await axe.run(page, {
    // The test browser draws nothing on screen, so colour contrast cannot be measured here.
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map((violation) => violation.id);
}
