import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import UploadButton from "../../../src/components/upload/UploadButton";
import UploadPill from "../../../src/components/upload/UploadPill";
import "../../../src/css/index.css";
import UploadStore from "../../../src/utilities/UploadStore";
import { catchNotifications } from "../../common/Notifications";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../../common/Uploads";

setUpFakeUploads();

beforeEach(async () => {
  catchNotifications();
  await page.viewport(800, 600);
});

afterEach(cleanup);

const megabyte = 1024 * 1024;

function rows(): Array<string> {
  return screen.getAllByRole("listitem").map((row) => row.textContent);
}

function picker(): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>("Files to upload");
}

describe("the dialog", () => {
  beforeEach(async () => {
    render(<UploadButton path="Videos/2024" />);
    await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  });

  it("uploads the picked files to its file directory, and shows how far they are", async () => {
    expect(screen.getByRole("dialog", { name: "Upload to 2024" })).toBeDefined();

    await userEvent.upload(picker(), [fileOfSize(4 * megabyte, "a.mp4"), fileOfSize(megabyte, "b.mp4")]);
    await waitFor(() => expect(rows()).toHaveLength(2));
    sentFiles[0].reportProgress(megabyte);

    await waitFor(() =>
      expect(rows()).toEqual(["a.mp4Videos/2024 · 1.0 MB of 4.0 MB · 25%", "b.mp4Videos/2024 · Waiting · 1.0 MB"]),
    );
    expect(sentFiles.map((file) => file.path)).toEqual(["Videos/2024"]);
    expect(screen.getByRole<HTMLProgressElement>("progressbar", { name: "a.mp4" }).position).toBe(0.25);
  });

  it("shows why a file failed, and lets the same one be picked again", async () => {
    const reason = "'a.mp4' can't be saved here: its name may be taken.";
    await userEvent.upload(picker(), fileOfSize(3, "a.mp4"));
    await waitFor(() => expect(sentFiles).toHaveLength(1));

    sentFiles[0].finish(reason);

    await waitFor(() => expect(rows()).toEqual([`a.mp4Videos/2024 · ${reason}`]));
    expect(screen.queryByRole("button", { name: "Cancel a.mp4" })).toBeNull();
    await userEvent.upload(picker(), fileOfSize(3, "a.mp4"));
    await waitFor(() => expect(sentFiles).toHaveLength(2));
  });

  it("cancels one file, or all of them", async () => {
    await userEvent.upload(picker(), ["a.mp4", "b.mp4", "c.mp4"].map((name) => fileOfSize(3, name)));

    await userEvent.click(await screen.findByRole("button", { name: "Cancel a.mp4" }));
    await waitFor(() => expect(sentFiles.map((file) => file.name)).toEqual(["a.mp4", "b.mp4"]));

    await userEvent.click(screen.getByRole("button", { name: "Cancel all" }));
    await waitFor(() => expect(screen.queryAllByRole("listitem")).toEqual([]));
    expect(sentFiles).toHaveLength(2);
  });

  // A file picker closed without a choice sends a cancel event, which goes up to the dialog
  it("stays open when the file picker is closed without a choice", async () => {
    picker().dispatchEvent(new Event("cancel", { bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("closes while the uploads go on", async () => {
    await userEvent.upload(picker(), fileOfSize(3, "a.mp4"));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentFiles[0].signal.aborted).toBe(false);
  });

  it("fits a phone, however many files there are", async () => {
    await page.viewport(360, 640);
    await userEvent.upload(
      picker(),
      Array.from({ length: 30 }, (_, index) => fileOfSize(3, `${"A long name ".repeat(8)}${index}.mp4`)),
    );
    await waitFor(() => expect(rows()).toHaveLength(30));

    // Nothing is cut off
    const dialog = screen.getByRole("dialog");
    const box = dialog.getBoundingClientRect();
    expect(dialog.scrollWidth).toBe(dialog.clientWidth);
    expect(box.left).toBeGreaterThan(0);
    expect(box.right).toBeLessThan(360);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(640);
    const list = screen.getByRole("list", { name: "Uploads" });
    expect(list.scrollWidth).toBe(list.clientWidth);
    // The rows keep their height, and the list scrolls
    expect(screen.getAllByRole("listitem").every((row) => row.scrollHeight <= row.clientHeight)).toBe(true);
  });
});

describe("the pill", () => {
  function pill(): HTMLElement {
    return screen.getByRole("button", { name: /^Uploading/ });
  }

  it("is there while files are on their way, and tells how far they all are", async () => {
    render(<UploadPill isInert={false} />);
    expect(screen.queryByRole("button")).toBeNull();

    UploadStore.add([fileOfSize(30, "a.mp4"), fileOfSize(70, "b.mp4")], "Videos");
    await waitFor(() => expect(pill().textContent).toBe("Uploading 2 files · 0%"));

    sentFiles[0].reportProgress(30);
    sentFiles[0].finish();
    await waitFor(() => expect(pill().textContent).toBe("Uploading 1 file · 30%"));

    sentFiles[1].finish();
    await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  });

  it("opens the list of them, which stays when the last one is through", async () => {
    render(<UploadPill isInert={false} />);
    UploadStore.add([fileOfSize(30, "a.mp4")], "Videos");
    await waitFor(() => expect(pill()).toBeDefined());

    await userEvent.click(pill());
    const dialog = screen.getByRole("dialog", { name: "Uploads" });
    expect(within(dialog).queryByLabelText("Files to upload")).toBeNull();
    sentFiles[0].reportProgress(30);
    sentFiles[0].finish();

    await waitFor(() => expect(rows()).toEqual(["a.mp4Videos · Uploaded · 30 B"]));
  });
});
