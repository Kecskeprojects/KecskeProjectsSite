import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import Dialog from "../../../src/components/Dialog";
import MediaPlayer from "../../../src/components/viewer/MediaPlayer";
import "../../../src/css/index.css";
import Constants from "../../../src/enum/Constants";
import FileData from "../../../src/models/FileData";
import FileRouteTools from "../../../src/tools/files/FileRouteTools";
import clipAddress from "../../common/clip.mp4?url";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { file } from "../../common/Library";
import soundAddress from "../../common/sound.mp3?url";
import subtitlesAddress from "../../common/subtitles.mkv?url";

// The real Movi Player with files of three seconds, in a dialog as in the viewer. A new version of it has to pass these
setUpFakeBackend();
afterEach(cleanup);

type Player = HTMLElementTagNameMap["movi-player"];

const onClose = vi.fn();

function viewer(name: string, sizeInBytes?: number): JSX.Element {
  return (
    <Dialog isFrameless label="Viewer" onClose={onClose}>
      <div className="file-preview" style={{ width: 640, height: 360 }}>
        <MediaPlayer key={name} file={new FileData(file("Films", name, sizeInBytes))} />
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

async function open(name: string, sizeInBytes?: number): Promise<(name: string) => void> {
  const addresses = new Map([
    ["clip.mp4", clipAddress],
    ["other.mp4", clipAddress],
    ["sound.mp3", soundAddress],
    ["subtitles.mkv", subtitlesAddress],
  ]);
  vi.spyOn(FileRouteTools, "getBackendFileAddress").mockImplementation((_, file) => addresses.get(file) ?? "");
  const { rerender } = render(viewer(name, sizeInBytes));
  await waitForFile();
  return (next) => rerender(viewer(next));
}

describe("a video", () => {
  it("plays with the space bar as soon as it is there", async () => {
    await open("clip.mp4");

    await userEvent.keyboard(" ");

    await waitFor(() => expect(player().currentTime).toBeGreaterThan(0.2), { timeout: 5000 });
  });

  it("has its right-click menu in the dialog, which would cover it otherwise", async () => {
    await open("clip.mp4");

    await userEvent.click(player(), { button: "right" });

    await waitFor(() => expect(document.querySelector("dialog [data-movi-menu-portal]")).not.toBeNull());
  });
});

// By its whole path, as two folders can have a film of the same name. The player asks only in files longer than these
it("remembers where a film was left, but not a sound", async () => {
  localStorage.clear();

  for (const name of ["clip.mp4", "sound.mp3"]) {
    await open(name);
    await userEvent.keyboard(" ");
    await waitFor(() => expect(player().currentTime).toBeGreaterThan(0.2), { timeout: 5000 });
    cleanup();
  }

  expect(Object.keys(localStorage).filter((key) => key.startsWith("movi-resume"))).toEqual(["movi-resume:Films/clip.mp4"]);
});

// The player's own setting comes after the file has begun to load, and turns what it has read by then into zeros
describe("the size of the buffer", () => {
  it.each([
    ["keeps a smaller file whole", 200, Constants.PlayerWholeFileInMB],
    ["is limited for a larger file", 300, Constants.PlayerBufferInMB],
  ])("%s, already with the first request", async (_, sizeInMB, expected) => {
    const limits: Array<number> = [];
    const { fetch } = window;
    vi.spyOn(window, "fetch").mockImplementation((...request) => {
      const source = Reflect.get(player().player ?? {}, "source") as { maxBufferSizeMB: number } | null | undefined;
      limits.push(...(source ? [source.maxBufferSizeMB] : []));
      return fetch(...request);
    });

    await open("clip.mp4", sizeInMB * 1024 * 1024);

    expect(new Set(limits)).toEqual(new Set([expected]));
  });
});

// The film has two subtitle tracks: a styled one and a plain one. The styled one has a green box over the picture's top
// left quarter, and in the bottom right one a red A of a font inside the film, in which that letter is a full square
describe("styled subtitles", () => {
  const green = [0, 255, 0, 255];
  const red = [255, 0, 0, 255];
  const nothing = [0, 0, 0, 0];
  const ownSubtitles = () => player().shadowRoot?.querySelector<HTMLElement>(".movi-subtitle-overlay");
  const styledSubtitles = () => {
    const element = ownSubtitles()?.previousElementSibling;
    return element instanceof HTMLCanvasElement ? element : undefined;
  };

  async function turnOn(codec: string): Promise<void> {
    const track = player()
      .player?.getSubtitleTracks()
      .find((t) => t.codec === codec);
    await player().player?.selectSubtitleTrack(track?.id ?? null);
  }

  // The color at a place given in parts of the width and the height
  function colorAt(x: number, y: number): Array<number> {
    const copy = new OffscreenCanvas(100, 100);
    const context = copy.getContext("2d");
    const canvas = styledSubtitles();
    if (canvas && canvas.width > 0) {
      context?.drawImage(canvas, 0, 0, 100, 100);
    }

    return [...(context?.getImageData(x * 100, y * 100, 1, 1).data ?? [])];
  }

  it("are drawn in their color and place", async () => {
    await open("subtitles.mkv");

    await turnOn("ass");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(colorAt(0.25, 0.25)).toEqual(green), { timeout: 10_000 });
    expect(colorAt(0.75, 0.25)).toEqual(nothing);
    expect(colorAt(0.25, 0.75)).toEqual(nothing);
  });

  it("are written in the font inside the film", async () => {
    await open("subtitles.mkv");

    await turnOn("ass");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(colorAt(0.75, 0.75)).toEqual(red), { timeout: 10_000 });
    // The square's corners, where the A of any other font has nothing
    expect(colorAt(0.65, 0.56)).toEqual(red);
    expect(colorAt(0.85, 0.56)).toEqual(red);
  });

  // libass doesn't draw a line again that was taken away and comes back looking the same
  it("stay when the film jumps to another moment of the same line", async () => {
    await open("subtitles.mkv");
    await turnOn("ass");
    await userEvent.keyboard(" ");
    await waitFor(() => expect(colorAt(0.25, 0.25)).toEqual(green), { timeout: 10_000 });

    player().currentTime = 0.5;
    await new Promise((resolve) => setTimeout(resolve, 700));

    expect(colorAt(0.25, 0.25)).toEqual(green);
  });

  it("go with the player's own subtitles, which picture-in-picture moves to another window", async () => {
    await open("subtitles.mkv");
    await turnOn("ass");
    await waitFor(() => expect(styledSubtitles()).toBeDefined());
    const canvas = styledSubtitles();
    const otherPlace = document.createElement("div");

    otherPlace.append(ownSubtitles() ?? "");

    await waitFor(() => expect(otherPlace.firstElementChild).toBe(canvas));
  });

  it("are gone when a plain track is chosen, which the player shows itself", async () => {
    await open("subtitles.mkv");
    await turnOn("ass");
    await waitFor(() => expect(styledSubtitles()).toBeDefined());
    const canvas = styledSubtitles();

    await turnOn("subrip");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(ownSubtitles()?.textContent).toContain("Plain"), { timeout: 10_000 });
    expect(canvas?.isConnected).toBe(false);
    expect(styledSubtitles()).toBeUndefined();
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
