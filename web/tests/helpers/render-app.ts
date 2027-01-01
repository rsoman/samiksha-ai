import { render, type RenderResult } from "@testing-library/vue";
import { createMemoryHistory } from "vue-router";
import App from "../../src/App.vue";
import { createAppRouter } from "../../src/router";

/** Opens the whole app at the given address, with its real router and pages, and waits until the page is shown. */
export async function renderApp(path: string): Promise<RenderResult> {
  const router = createAppRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  return render(App, { global: { plugins: [router] } });
}
