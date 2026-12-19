import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// All the CSS, in this order, so a page file wins over the base
import "./css/variables.css";
import "./css/base.css";
import "./css/App.css";
import "./css/Login.css";
import "./css/Notification.css";
import App from "./App.tsx";
import ThemeStore from "./utilities/ThemeStore.ts";

// index.html holds it; without it there is nothing to render into
const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html has no element with the id root.");
}

ThemeStore.apply();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
