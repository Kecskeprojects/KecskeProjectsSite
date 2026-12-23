import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler runs through Babel, since plugin-react 6 has no babel option of its own
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    // The backend (IIS Express) under the page's own address, as on the live site: the player sends its requests without the
    // login cookie to any other. Its certificate is this PC's own, which Node doesn't know
    proxy: { "/api": { target: "https://localhost:44393", changeOrigin: true, secure: false } },
  },
});
