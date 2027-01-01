import js from "@eslint/js";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import pluginVue from "eslint-plugin-vue";
import tseslint from "typescript-eslint";
import vueParser from "vue-eslint-parser";

export default tseslint.config(
  { ignores: ["dist", "coverage", "eslint.config.js"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...pluginVue.configs["flat/recommended"],
  {
    files: ["**/*.ts", "**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".vue"],
      },
    },
    plugins: { "import-x": importX },
    settings: {
      // Lets the layer check find a file that is imported without its extension.
      "import-x/resolver-next": [createNodeResolver({ extensions: [".ts", ".vue", ".js"] })],
    },
    rules: {
      // Fixed sets of values are unions of strings, not enums.
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use a union of string literals instead." },
      ],
      // Text from a reader or a model must never be shown as HTML.
      "vue/no-v-html": "error",
      // Each layer may only use the layers below it: pages, then composables, then the API module, then domain code.
      "import-x/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/domain",
              from: ["./src/features", "./src/api", "./src/router.ts", "./src/App.vue"],
              message: "Domain code is plain TypeScript and uses no other layer.",
            },
            {
              target: "./src/api",
              from: ["./src/features", "./src/router.ts", "./src/App.vue"],
              message: "The API module does not use pages or composables.",
            },
            {
              target: "./src/features/*/composables/**",
              from: "./src/features/*/views/**",
              message: "A composable does not use a page.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      // Domain code imports no framework, HTTP client or browser API.
      "no-restricted-imports": ["error", { patterns: ["vue", "vue-router", "@vue/*", "axios"] }],
    },
  },
);
