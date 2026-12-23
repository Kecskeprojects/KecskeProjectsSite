import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import Dialog from "../../../src/components/Dialog";
import MediaPlayer from "../../../src/components/viewer/MediaPlayer";
import "../../../src/css/index.css";
import FileData from "../../../src/models/FileData";
import FileRouteTools from "../../../src/tools/files/FileRouteTools";
import clipAddress from "../../common/clip.mp4?url";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { file } from "../../common/Library";
import soundAddress from "../../common/sound.mp3?url";

// The real Movi Player with files of three seconds, in a dialog as in the viewer. A new version of it has to pass these
setUpFakeBackend();
afterEach(cleanup);

type Player = HTMLElementTagNameMap["movi-player"];

const onError = vi.fn();
const onClose = vi.fn();

function viewer(name: string): JSX.Element {
  return (
    <Dialog label="Viewer" onClose={onClose}>
      <div className="file-preview" style={{ width: 640, height: 360 }}>
        <MediaPlayer key={name} file={new FileData(file("Films", name))} onError={onError} />
      </div>
      <button>Next</button>
    </Dialog>
  );
}

function player(): Player {
  const element = document.querySelector("movi-player");
  if (!element) {
    throw new Error("The player isn't there yet");
  }

  return element;
}

async function waitForFile(): Promise<void> {
  await waitFor(() => expect(player().duration).toBeCloseTo(3, 0), { timeout: 10_000 });
}

async function open(name: string): Promise<(name: string) => void> {
  vi.spyOn(FileRouteTools, "getBackendFileAddress").mockImplementation((_, fileName) =>
    fileName.endsWith(".mp3") ? soundAddress : clipAddress,
  );
  const { rerender } = render(viewer(name));
  await waitForFile();
  return (next) => rerender(viewer(next));
}

describe("a video", () => {
  it("plays with the space bar as soon as it is there", async () => {
    await open("clip.mp4");
    expect(screen.queryByRole("status")).toBeNull();

    await userEvent.keyboard(" ");

    await waitFor(() => expect(player().currentTime).toBeGreaterThan(0.2), { timeout: 5000 });
    expect(onError).not.toHaveBeenCalled();
  });

  it("asks nothing from another site, not even a font", async () => {
    await open("clip.mp4");
    await new Promise((resolve) => setTimeout(resolve, 300));

    const addresses = performance.getEntriesByType("resource").map((entry) => new URL(entry.name).origin);
    expect(new Set(addresses)).toEqual(new Set([location.origin]));
    expect(player().shadowRoot?.querySelector("style[data-movi-font]")?.textContent).toBe("");
  });

  it("has its right-click menu in the dialog, which would cover it otherwise", async () => {
    await open("clip.mp4");

    await userEvent.click(player(), { button: "right" });

    await waitFor(() => expect(document.querySelector("dialog [data-movi-menu-portal]")).not.toBeNull());
  });
});

// After an upload, for one: the same file is then another object
it("goes on when the list is loaded again", async () => {
  const show = await open("clip.mp4");
  const first = player();

  show("clip.mp4");
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(player()).toBe(first);
});

describe("the focus", () => {
  it("goes on to the next file's player", async () => {
    const show = await open("clip.mp4");
    const first = player();

    show("other.mp4");
    await waitFor(() => expect(player()).not.toBe(first));

    expect(document.activeElement).toBe(player());
    expect(document.querySelectorAll("movi-player")).toHaveLength(1);
  });

  it("stays on a button that opened the next file", async () => {
    const show = await open("clip.mp4");
    const first = player();
    const next = screen.getByRole("button", { name: "Next" });
    next.focus();

    show("other.mp4");
    await waitFor(() => expect(player()).not.toBe(first));

    expect(document.activeElement).toBe(next);
  });
});

describe("a sound", () => {
  it("without a cover is a bar under the file's tile", async () => {
    await open("sound.mp3");

    await waitFor(() => expect(document.querySelector(".thumb .caption")?.textContent).toBe(".mp3"));
    expect(player().getBoundingClientRect().height).toBeLessThan(100);
  });
});
