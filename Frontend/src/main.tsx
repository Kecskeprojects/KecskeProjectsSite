import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./css/index.css";
import App from "./App.tsx";
import ThemeStore from "./utilities/ThemeStore.ts";

// index.html holds it; without it there is nothing to render into
const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html has no element with the id root.");
}

ThemeStore.apply();

// Otherwise the browser scrolls to where the page was left, after Back and after a reload
window.history.scrollRestoration = "manual";

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
