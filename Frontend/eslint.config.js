import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Blocks apply in order, and a later one wins. Every choice that differs from the rule sets has its reason next to it; a
// rule switched off in the code needs one too: // eslint-disable-next-line rule-name -- reason
export default defineConfig([
  // Generated output (the build, and the coverage report's HTML and scripts), and UI-Test, a static design mock-up in plain
  // browser JavaScript that isn't part of the app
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
        // The type-checked rules read each file's types through the tsconfig that holds it (tsconfig.json references them)
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  js.configs.recommended,
  // typescript-eslint's strictest sets that use the compiler's types; strictTypeChecked includes recommendedTypeChecked
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite(),
  {
    // This file is plain JavaScript, outside every tsconfig, so it has no types to check against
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
      // An arrow function's short form may hand on a call that returns nothing: () => setFiles(data), as React's event
      // handlers and promise callbacks do. Elsewhere a void call still has to stand on its own
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      // An empty arrow function is a deliberate "do nothing" (an input nobody listens to, a silenced spy in the tests);
      // an empty named function or method still looks like a forgotten body
      "@typescript-eslint/no-empty-function": ["error", { allow: ["arrowFunctions"] }],
      // Keys and URLs are built from numbers, which a template string writes the same on every machine (JavaScript,
      // unlike C#, doesn't format them by the culture). Other non-text values still have to be converted on purpose
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // this: void marks a static method that can be passed on unbound (NotificationStore.subscribe to React), which is
      // unbound-method's own fix; void stays wrong everywhere else
      "@typescript-eslint/no-invalid-void-type": ["error", { allowAsThisParameter: true }],
    },
  },
  {
    // Checking a mocked method (expect(AccountService.Login).toHaveBeenCalled()) reads it without calling it, which isn't
    // the unbound call this rule is about
    files: ["tests/**"],
    rules: {
      "@typescript-eslint/unbound-method": "off",
    },
  },
]);
