import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler runs through Babel, since plugin-react 6 has no babel option of its own
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
