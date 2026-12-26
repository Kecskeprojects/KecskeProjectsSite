import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dialog from "../../../src/components/Dialog";
import FileDrop from "../../../src/components/upload/FileDrop";
import "../../../src/css/index.css";
import LogTools from "../../../src/tools/LogTools";
import { catchNotifications } from "../../common/Notifications";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../../common/Uploads";

setUpFakeUploads();

beforeEach(catchNotifications);

afterEach(cleanup);

const onDrop = vi.fn();

const files = [fileOfSize(3, "a.mp4"), fileOfSize(3, "b.mp4")];

function dragOf(...dragged: Array<File | string>): DataTransfer {
  const data = new DataTransfer();
  dragged.forEach((item) => (typeof item === "string" ? data.items.add(item, "text/uri-list") : data.items.add(item)));
  return data;
}

// Whether the page took the event, or left it to the browser
function send(type: string, dataTransfer: DataTransfer, target: Element = document.body): boolean {
  return !target.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
}

function sign(): HTMLElement {
  return screen.getByText("Drop to upload to 2024");
}

describe("FileDrop", () => {
  it("shows where dragged files go, until they leave the window", () => {
    render(<FileDrop path="Videos/2024" onDrop={onDrop} />);
    expect(sign().checkVisibility()).toBe(false);

    expect(send("dragover", dragOf(...files))).toBe(true);
    expect(send("dragover", dragOf(...files))).toBe(true);
    expect(sign().checkVisibility()).toBe(true);

    send("dragleave", dragOf(...files));
    expect(sign().checkVisibility()).toBe(false);
  });

  it("uploads what is dropped, also over a dialog, which the sign covers", () => {
    render(
      <>
        <FileDrop path="Videos/2024" onDrop={onDrop} />
        <Dialog label="Test" onClose={() => {}}>
          <p>Over the page</p>
        </Dialog>
      </>,
    );
    const inDialog = screen.getByText("Over the page");

    send("dragover", dragOf(...files), inDialog);
    // From one element to the next, which isn't out of the window
    inDialog.dispatchEvent(new DragEvent("dragleave", { bubbles: true, relatedTarget: document.body }));
    expect(sign().checkVisibility()).toBe(true);
    expect(send("drop", dragOf(...files), inDialog)).toBe(true);

    expect(sign().checkVisibility()).toBe(false);
    expect(sentFiles.map(({ name, path }) => [name, path])).toEqual([["a.mp4", "Videos/2024"]]);
    expect(onDrop).toHaveBeenCalledOnce();
  });

  it("leaves a dragged link alone", () => {
    render(<FileDrop path="Videos/2024" onDrop={onDrop} />);
    const link = dragOf("https://example.com/");

    expect([send("dragover", link), send("drop", link)]).toEqual([false, false]);
    expect(sign().checkVisibility()).toBe(false);
    expect(sentFiles).toEqual([]);
  });

  it("says that a folder can't be uploaded, and takes the files beside it", () => {
    render(<FileDrop path="Videos/2024" onDrop={onDrop} />);
    // Only a real drag has a folder, and it comes as a file too
    vi.spyOn(DataTransferItem.prototype, "webkitGetAsEntry").mockReturnValueOnce({ isDirectory: true } as FileSystemEntry);

    send("drop", dragOf(fileOfSize(0, "Summer"), files[0]));

    expect(sentFiles.map((file) => file.name)).toEqual(["a.mp4"]);
    expect(LogTools.setErrorNotification).toHaveBeenCalledExactlyOnceWith("A folder can't be uploaded, only the files in it.");
  });

  it("no longer takes files once its page is gone", () => {
    render(<FileDrop path="Videos/2024" onDrop={onDrop} />).unmount();

    expect(send("dragover", dragOf(...files))).toBe(false);
  });
});
