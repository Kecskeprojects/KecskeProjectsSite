import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Later blocks win. Each change from the rule sets has its reason, as does a disable comment: -- reason
export default defineConfig([
  // Generated output, and UI-Test, a static mock-up that isn't part of the app
  globalIgnores(["dist", "coverage", "UI-Test"]),
  {
    // A disable comment that no longer disables anything is an error, so none outlives its reason
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        // The type-checked rules read each file's types through its tsconfig
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Loaded by the page as it is
    files: ["public/**/*.js"],
    languageOptions: { globals: globals.browser, sourceType: "script" },
  },
  js.configs.recommended,
  // typescript-eslint's strictest typed sets (strictTypeChecked includes recommendedTypeChecked)
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite(),
  {
    // Plain JavaScript, outside every tsconfig, so there are no types to check
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      // The services and tools are static classes, like Tools/ in the backend
      "@typescript-eslint/no-extraneous-class": "off",
      // Array<T>, as the code writes it
      "@typescript-eslint/array-type": ["error", { default: "generic" }],
      // Allows () => setFiles(data), as event handlers and promise callbacks are written
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      // An empty arrow function is a deliberate no-op; an empty named function still looks forgotten
      "@typescript-eslint/no-empty-function": ["error", { allow: ["arrowFunctions"] }],
      // Keys and URLs contain numbers, which JavaScript doesn't format by culture
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // this: void marks a static method passed on unbound, as unbound-method suggests
      "@typescript-eslint/no-invalid-void-type": ["error", { allowAsThisParameter: true }],
    },
  },
  {
    // expect(mock).toHaveBeenCalled() reads a method without calling it, which isn't what this rule is about
    files: ["tests/**"],
    rules: {
      "@typescript-eslint/unbound-method": "off",
    },
  },
]);
