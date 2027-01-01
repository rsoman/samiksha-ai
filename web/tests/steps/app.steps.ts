import type { RenderResult } from "@testing-library/vue";
import { Given, QuickPickleWorld, setWorldConstructor, Then, When } from "quickpickle";
import { expect } from "vitest";
import { findAccessibilityProblems } from "../helpers/accessibility";
import { renderApp } from "../helpers/render-app";

/** Holds what one scenario has shown so far, so later steps can check it. */
class WebWorld extends QuickPickleWorld {
  page: RenderResult | undefined;
  address = "/";

  /** Returns the shown page, or fails the step when no page has been opened yet. */
  shownPage(): RenderResult {
    if (this.page === undefined) {
      throw new Error("No page is shown yet: add a step that opens a page first.");
    }
    return this.page;
  }
}

setWorldConstructor(WebWorld);

Given("the web app is started", (world: WebWorld) => {
  world.address = "/";
});

When("a reader opens the home page", async (world: WebWorld) => {
  world.page = await renderApp(world.address);
});

Then("the page heading reads {string}", (world: WebWorld, heading: string) => {
  expect(world.shownPage().getByRole("heading", { level: 1 }).textContent).toBe(heading);
});

Then("the page has no accessibility problems", async (world: WebWorld) => {
  expect(await findAccessibilityProblems(world.shownPage().container)).toEqual([]);
});
