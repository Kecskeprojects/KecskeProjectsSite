import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler (babel-plugin-react-compiler) runs through Babel next to the React plugin. plugin-react 6 dropped
  // its own babel option and ignored it without a word, so the compiler didn't run from 2026-06-10 to 2026-11-30;
  // tsconfig.node.json now type-checks this file, which rejects an option that no longer exists
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
