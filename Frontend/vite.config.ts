import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler runs through Babel, since plugin-react 6 has no babel option of its own
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    // 3.6 MB of the site's one script are Movi Player
    chunkSizeWarningLimit: 4500,
    // Movi mentions CommonJS's `exports`, but only after checking that it is there
    rolldownOptions: { checks: { commonJsVariableInEsm: false } },
  },
  // For npm run dev only
  server: {
    // The backend (IIS Express) under the page's own address, as IIS has it on the live site: the player sends its requests
    // without the login cookie to any other. Its certificate is this PC's own, which Node doesn't know
    proxy: { "/api": { target: "https://localhost:44393", changeOrigin: true, secure: false } },
  },
});
