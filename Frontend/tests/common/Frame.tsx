import { screen } from "@testing-library/react";
import { Link, Route } from "react-router-dom";
import Notification from "../../src/components/Notification";
import Layout from "../../src/layout/Layout";
import { answerLibrary, category } from "./Library";
import { loggedInUser, renderAt } from "./Rendering";

// The frame and the toasts, as in App, once the one category has arrived. Each page has something to find it by
export async function renderFrame(path = "/files", user = loggedInUser()): Promise<void> {
  answerLibrary([category("Videos", 12)], { Videos: ["2023", "2024"] });
  renderAt(
    path,
    <Route element={<Notification />}>
      <Route path="/" element={<Layout />}>
        <Route path="files" element={<Link to="/files/Videos">A card</Link>} />
        <Route path="files/*" element={<p>File page</p>} />
      </Route>
    </Route>,
    user,
  );
  // Also where the sidebar is hidden
  await screen.findByRole("link", { name: /^Videos/, hidden: true });
}
