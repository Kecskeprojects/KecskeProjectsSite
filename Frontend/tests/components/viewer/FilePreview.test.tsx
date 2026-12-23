// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import FilePreview from "../../../src/components/viewer/FilePreview";
import FileData from "../../../src/models/FileData";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { file } from "../../common/Library";

// As when a new version of the site has replaced the file with the player in it
vi.mock("movi-player/element/slim", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

setUpFakeBackend();
afterEach(cleanup);

it.each(["film.mkv", "song.mp3"])("shows the tile of %s when the player can't be loaded", async (name) => {
  render(<FilePreview file={new FileData(file("Films", name))} />);

  expect(await screen.findByText("This file can't be shown here, but you can download it.")).toBeDefined();
});
