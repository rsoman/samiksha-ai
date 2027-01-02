import { quickpickle } from "quickpickle";
import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The SWC compiler keeps the type details that NestJS needs to hand each class its dependencies.
  plugins: [swc.vite({ module: { type: "es6" } }), quickpickle()],
  test: {
    environment: "node",
    include: ["test/**/*.feature", "test/**/*.test.ts"],
    setupFiles: [
      "test/steps/api.steps.ts",
      "test/steps/book-link.steps.ts",
      "test/steps/book-fetch.steps.ts",
    ],
  },
});
