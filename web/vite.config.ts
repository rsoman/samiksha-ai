import vue from "@vitejs/plugin-vue";
import { quickpickle } from "quickpickle";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [vue(), quickpickle()],
  test: {
    environment: "jsdom",
    include: ["tests/**/*.feature", "tests/**/*.test.ts"],
    setupFiles: ["tests/steps/app.steps.ts"],
    // QuickPickle loads an image helper by a path that only Vite can find, so Vite must load QuickPickle too.
    server: { deps: { inline: ["quickpickle"] } },
  },
});
