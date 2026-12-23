// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import LogTools from "../../src/tools/LogTools";
import UploadStore from "../../src/utilities/UploadStore";
import { catchNotifications } from "../common/Notifications";
import { fileOfSize, sentFiles, settleUploads, setUpFakeUploads } from "../common/Uploads";

setUpFakeUploads();

beforeEach(catchNotifications);

const [a, b, c] = ["a.mp4", "b.mp4", "c.mp4"].map((name) => fileOfSize(10, name));

function sentNames(): Array<string> {
  return sentFiles.map((file) => file.name);
}

function shown(): Array<string> {
  return UploadStore.getSnapshot().map((upload) => `${upload.file.name} ${upload.sentBytes}`);
}

async function finish(isSaved?: boolean): Promise<void> {
  sentFiles.at(-1)?.finish(isSaved);
  await settleUploads();
}

describe("the files", () => {
  it("go one after the other, also those added later", async () => {
    UploadStore.add([a, b], "Videos");
    UploadStore.add([c], "Videos");
    expect(sentNames()).toEqual(["a.mp4"]);

    await finish();
    expect(sentNames()).toEqual(["a.mp4", "b.mp4"]);

    // A file that failed doesn't stop the others
    await finish(false);
    expect(sentNames()).toEqual(["a.mp4", "b.mp4", "c.mp4"]);
    expect(sentFiles[2].path).toBe("Videos");
  });

  it("are listed until they are through, with how far the first one is", async () => {
    UploadStore.add([a, b], "Videos");
    sentFiles[0].reportProgress(4);
    expect(shown()).toEqual(["a.mp4 4", "b.mp4 0"]);

    await finish();
    expect(shown()).toEqual(["b.mp4 0"]);

    await finish();
    expect(shown()).toEqual([]);
  });
});

describe("when all files are through", () => {
  // The count goes on from test to test
  it("the lists have to load again, once", async () => {
    const before = UploadStore.getFinishedCount();
    UploadStore.add([a, b], "Videos");
    await finish();
    expect(UploadStore.getFinishedCount()).toBe(before);

    await finish();
    expect(UploadStore.getFinishedCount()).toBe(before + 1);
  });

  it.each([
    { saved: [true, true], message: "2 files uploaded." },
    { saved: [true, false], message: "1 of 2 files uploaded." },
  ])("one message says $message", async ({ saved, message }) => {
    UploadStore.add([a, b], "Videos");

    await finish(saved[0]);
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
    await finish(saved[1]);

    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith(message);
  });

  it("there is no message when none was saved", async () => {
    UploadStore.add([a], "Videos");
    await finish(false);

    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
  });
});

describe("cancelling", () => {
  it("ends the file on its way and sends no more", async () => {
    UploadStore.add([a, b, c], "Videos");

    UploadStore.cancelAll();
    await settleUploads();

    expect(sentFiles[0].signal.aborted).toBe(true);
    expect(sentNames()).toEqual(["a.mp4"]);
    expect(shown()).toEqual([]);
  });

  it("counts only what was sent before", async () => {
    UploadStore.add([a, b, c], "Videos");
    await finish();

    UploadStore.cancelAll();
    await settleUploads();

    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith("1 file uploaded.");
  });

  // The cancelled one is still ending when the next ones are added
  it("doesn't let two files go at the same time", async () => {
    UploadStore.add([a], "Videos");
    UploadStore.cancelAll();
    UploadStore.add([b, c], "Videos");
    expect(sentNames()).toEqual(["a.mp4"]);

    await settleUploads();
    expect(sentNames()).toEqual(["a.mp4", "b.mp4"]);
  });
});

describe("closing the site", () => {
  function isAskedFirst(): boolean {
    return !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  }

  it("is asked about while files are on their way", async () => {
    expect(isAskedFirst()).toBe(false);

    UploadStore.add([a], "Videos");
    expect(isAskedFirst()).toBe(true);

    await finish();
    expect(isAskedFirst()).toBe(false);
  });
});
