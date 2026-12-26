import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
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

function pill(): HTMLElement {
  return screen.getByRole("button", { name: /^Uploading/ });
}

describe("the pill", () => {
  it("is there while files are on their way, and tells how far the first one is", async () => {
    render(<UploadPill isInert={false} />);
    expect(screen.queryByRole("button")).toBeNull();

    UploadStore.add([fileOfSize(30, "a.mp4"), fileOfSize(70, "b.mp4")], "Videos");
    await waitFor(() => expect(pill().textContent).toBe("Uploading 2 files"));
    sentFiles[0].reportProgress(15);
    await waitFor(() => expect(pill().querySelector("progress")?.position).toBe(0.5));

    sentFiles[0].finish();
    await waitFor(() => expect(pill().textContent).toBe("Uploading 1 file"));

    sentFiles[1].finish();
    await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  });
});

describe("the dialog it opens", () => {
  async function openDialog(...uploads: Array<File>): Promise<HTMLElement> {
    render(<UploadPill isInert={false} />);
    UploadStore.add(uploads, "Videos");
    await waitFor(() => expect(pill()).toBeDefined());
    await userEvent.click(pill());
    return screen.getByRole("dialog", { name: "Uploads" });
  }

  it("shows how far the files are, and stays when the last one is through", async () => {
    const dialog = await openDialog(fileOfSize(4 * megabyte, "a.mp4"), fileOfSize(megabyte, "b.mp4"));
    sentFiles[0].reportProgress(megabyte);

    await waitFor(() => expect(rows()).toEqual(["a.mp41.0 MB of 4.0 MB · 25%", "b.mp4Waiting · 1.0 MB"]));
    expect(screen.getByRole<HTMLProgressElement>("progressbar", { name: "a.mp4" }).position).toBe(0.25);

    sentFiles[0].finish();
    await waitFor(() => expect(sentFiles).toHaveLength(2));
    sentFiles[1].finish();
    await waitFor(() => expect(dialog.textContent).toContain("Nothing is being uploaded."));
  });

  it("cancels all of them", async () => {
    await openDialog(...["a.mp4", "b.mp4", "c.mp4"].map((name) => fileOfSize(3, name)));

    await userEvent.click(screen.getByRole("button", { name: "Cancel all" }));

    await waitFor(() => expect(screen.queryAllByRole("listitem")).toEqual([]));
    expect(screen.queryByRole("button", { name: "Cancel all" })).toBeNull();
    expect(sentFiles).toHaveLength(1);
  });

  it("closes while the uploads go on", async () => {
    await openDialog(fileOfSize(3, "a.mp4"));

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentFiles[0].signal.aborted).toBe(false);
  });

  it("fits a phone, however many files there are", async () => {
    await page.viewport(360, 640);
    const names = Array.from({ length: 30 }, (_, index) => `${"A long name ".repeat(8)}${index}.mp4`);
    const dialog = await openDialog(...names.map((name) => fileOfSize(3, name)));
    expect(rows()).toHaveLength(30);

    // Nothing is cut off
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
