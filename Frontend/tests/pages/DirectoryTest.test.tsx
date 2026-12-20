// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import DirectoryTest from "../../src/pages/DirectoryTest";
import { setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, requestedFileDirectoryLists } from "../common/Library";
import { loggedInUser, renderAt } from "../common/Rendering";

setUpFakeBackend();

afterEach(cleanup);

describe("DirectoryTest", () => {
  // The name was encoded twice, and the backend found no such folder
  it("opens a folder whose name has spaces and accents", async () => {
    answerLibrary([], { "Videók/Summer 2024": ["1. nap"] });

    renderAt(
      "/files/Vide%C3%B3k/Summer%202024",
      <Route path="/files/*" element={<DirectoryTest />} />,
      loggedInUser(),
    );

    const link = await screen.findByRole("link", { name: "1. nap" });
    expect(link.getAttribute("href")).toBe("/files/Vide%C3%B3k/Summer%202024/1.%20nap");
    expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/files/Vide%C3%B3k");
    expect(requestedFileDirectoryLists()).toEqual(["Videók/Summer 2024"]);
  });
});
