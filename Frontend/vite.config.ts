import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// Vite puts the CSS in the head, where Chrome draws nothing until it has loaded. In the body, index.html's background is there first
function moveCssIntoBody(): Plugin {
  return {
    name: "move-css-into-body",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: (html) => {
        const link = /<link rel="stylesheet".*?>/.exec(html)?.[0];
        if (!link) {
          throw new Error("The page has no CSS link to move into the body.");
        }

        return html.replace(link, "").replace('<div id="root">', `${link}$&`);
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // The React Compiler runs through Babel, since plugin-react 6 has no babel option of its own
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), moveCssIntoBody()],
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
