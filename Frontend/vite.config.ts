import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler runs through Babel, since plugin-react 6 has no babel option of its own
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    // Movi Player is one script of 3.6 MB, loaded with the first video or sound. The site's own has 0.4 MB
    chunkSizeWarningLimit: 4000,
    // It mentions CommonJS's `exports`, but only after checking that it is there
    rolldownOptions: { checks: { commonJsVariableInEsm: false } },
  },
  server: {
    // The backend (IIS Express) under the page's own address, as on the live site: the player sends its requests without the
    // login cookie to any other. Its certificate is this PC's own, which Node doesn't know
    proxy: { "/api": { target: "https://localhost:44393", changeOrigin: true, secure: false } },
  },
});
