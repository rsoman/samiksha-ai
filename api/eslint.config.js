import js from "@eslint/js";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", "eslint.config.js"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { "import-x": importX },
    settings: {
      // Lets the layer check follow imports written with a .js ending to their .ts files.
      "import-x/resolver-next": [createNodeResolver({ extensionAlias: { ".js": [".ts", ".js"] } })],
    },
    rules: {
      // NestJS modules and controllers are classes that only carry decorators.
      "@typescript-eslint/no-extraneous-class": ["error", { allowWithDecorator: true }],
      // Fixed sets of values are unions of strings, not enums.
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use a union of string literals instead." },
      ],
      // In each feature, a layer may only use the layers below it: entry, use cases, adapters, core.
      "import-x/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/*/core/**",
              from: ["./src/*/entry/**", "./src/*/use-cases/**", "./src/*/adapters/**"],
              message: "Core code uses no other layer.",
            },
            {
              target: "./src/*/adapters/**",
              from: ["./src/*/entry/**", "./src/*/use-cases/**"],
              message: "Adapters do not use entry points or use cases.",
            },
            {
              target: "./src/*/use-cases/**",
              from: "./src/*/entry/**",
              message: "Use cases do not use entry points.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/*/core/**/*.ts"],
    rules: {
      // Core code is plain TypeScript: no framework, HTTP library or Node API.
      "no-restricted-imports": ["error", { patterns: ["@nestjs/*", "express", "node:*"] }],
    },
  },
);
