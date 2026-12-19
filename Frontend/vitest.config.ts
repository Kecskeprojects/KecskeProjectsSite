import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

const browserTests = "tests/**/*.browser.test.tsx";

// https://vitest.dev/config/
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: { name: "node", include: ["tests/**/*.test.{ts,tsx}"], exclude: [browserTests] },
        },
        {
          // What only a browser shows: the window's width, the Tab key, where a click lands
          extends: true,
          test: {
            name: "browser",
            include: [browserTests],
            browser: {
              enabled: true,
              headless: true,
              provider: playwright({
                // The Chrome installed on this PC, so Playwright downloads no browser of its own
                launchOptions: { channel: "chrome" },
                // The site then doesn't animate, so nothing is measured halfway
                contextOptions: { reducedMotion: "reduce" },
              }),
              instances: [{ browser: "chromium" }],
              screenshotFailures: false,
            },
          },
        },
      ],
    },
  }),
);
