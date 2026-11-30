import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./css/index.css";

// index.html holds it; without it there is nothing to render into
const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html has no element with the id root.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
