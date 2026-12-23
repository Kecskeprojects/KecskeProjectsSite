// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import FileService from "../../src/services/FileService";
import LogTools from "../../src/tools/LogTools";
import UploadStore from "../../src/utilities/UploadStore";
import { catchNotifications } from "../common/Notifications";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../common/Uploads";

setUpFakeUploads();

beforeEach(catchNotifications);

const [a, b, c] = ["a.mp4", "b.mp4", "c.mp4"].map((name) => fileOfSize(10, name));

function sentNames(): Array<string> {
  return sentFiles.map((file) => file.name);
}

// What the page would show of each
function shown(): Array<string> {
  return UploadStore.getSnapshot().map((upload) => `${upload.file.name} ${upload.status} ${upload.sentBytes}`);
}

// Finishes the one on its way, and waits until the store has taken note
async function finish(error?: string): Promise<void> {
  sentFiles.at(-1)?.finish(error);
  await settle();
}

function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

describe("the order", () => {
  it("is one file after the other, also for those added later", async () => {
    UploadStore.add([a, b], "Videos");
    UploadStore.add([c], "Music");
    expect(sentNames()).toEqual(["a.mp4"]);

    await finish();
    expect(sentNames()).toEqual(["a.mp4", "b.mp4"]);

    await finish();
    expect(sentFiles.map(({ name, path }) => [name, path])).toEqual([
      ["a.mp4", "Videos"],
      ["b.mp4", "Videos"],
      ["c.mp4", "Music"],
    ]);
  });

  it("goes on after a file that failed, whose reason is shown once", async () => {
    UploadStore.add([a, b], "Videos");

    await finish("'a.mp4' can't be saved here.");

    expect(shown()).toEqual(["a.mp4 failed 0", "b.mp4 uploading 0"]);
    expect(UploadStore.getSnapshot()[0].error).toBe("'a.mp4' can't be saved here.");
    expect(LogTools.setErrorNotification).toHaveBeenCalledExactlyOnceWith("'a.mp4' can't be saved here.");
  });

  it("goes on after an unexpected error too", async () => {
    vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
    vi.mocked(FileService.Upload).mockRejectedValueOnce(new Error("Max file upload size parameter is incorrect!"));
    UploadStore.add([a, b], "Videos");

    await settle();

    expect(shown()).toEqual(["a.mp4 failed 0", "b.mp4 uploading 0"]);
  });
});

describe("the list", () => {
  it("shows how far each file is", async () => {
    UploadStore.add([a, b], "Videos");
    sentFiles[0].reportProgress(4);
    expect(shown()).toEqual(["a.mp4 uploading 4", "b.mp4 waiting 0"]);

    sentFiles[0].reportProgress(10);
    await finish();

    expect(shown()).toEqual(["a.mp4 done 10", "b.mp4 uploading 0"]);
  });

  it("keeps what is finished until the next files start anew", async () => {
    UploadStore.add([a], "Videos");
    await finish("No.");
    expect(shown()).toEqual(["a.mp4 failed 0"]);

    UploadStore.add([b], "Videos");
    expect(shown()).toEqual(["b.mp4 uploading 0"]);
  });
});

describe("cancelling", () => {
  it("ends the file on its way, and the next one starts", async () => {
    UploadStore.add([a, b], "Videos");

    UploadStore.cancel(UploadStore.getSnapshot()[0].id);
    await settle();

    expect(sentFiles[0].signal.aborted).toBe(true);
    expect(shown()).toEqual(["b.mp4 uploading 0"]);
    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
  });

  it("takes out a waiting file and leaves the others alone", async () => {
    UploadStore.add([a, b, c], "Videos");

    UploadStore.cancel(UploadStore.getSnapshot()[1].id);
    expect(sentFiles[0].signal.aborted).toBe(false);
    await finish();

    expect(sentNames()).toEqual(["a.mp4", "c.mp4"]);
  });

  it("of all of them leaves only what is finished", async () => {
    UploadStore.add([a, b, c], "Videos");
    await finish();

    UploadStore.cancelAll();
    await settle();

    expect(shown()).toEqual(["a.mp4 done 0"]);
    expect(sentNames()).toEqual(["a.mp4", "b.mp4"]);
  });

  // The cancelled one is still ending when the next one is added
  it("doesn't let two files go at the same time", async () => {
    UploadStore.add([a], "Videos");
    UploadStore.cancelAll();
    UploadStore.add([b, c], "Videos");
    await settle();

    expect(sentNames()).toEqual(["a.mp4", "b.mp4"]);
  });
});

describe("when the files of a file directory are through", () => {
  function changeCounts(): Array<number> {
    return ["", "Videos", "Videos/2024", "Music"].map((path) => UploadStore.getChangeCount(path));
  }

  // The counts go on from test to test
  it("its list and the one it is in are out of date, once for all of them", async () => {
    const before = changeCounts();
    UploadStore.add([a, b], "Videos/2024");
    await finish();
    expect(changeCounts()).toEqual(before);
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();

    await finish();

    expect(changeCounts().map((count, index) => count - before[index])).toEqual([0, 1, 1, 0]);
    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith("2 files uploaded to 2024.");
  });

  it("doesn't wait for files to another one", async () => {
    const before = changeCounts();
    UploadStore.add([a], "Music");
    UploadStore.add([b], "Videos");

    await finish();

    // Without a path are the categories
    expect(changeCounts().map((count, index) => count - before[index])).toEqual([1, 0, 0, 1]);
  });

  it("counts what was saved before the rest failed or was cancelled", async () => {
    UploadStore.add([a, b, c], "Videos");
    await finish();
    await finish("No.");
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();

    UploadStore.cancelAll();

    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith("1 file uploaded to Videos.");
  });

  it("changes nothing when none was saved", async () => {
    const before = changeCounts();
    UploadStore.add([a], "Videos");
    await finish("No.");

    expect(changeCounts()).toEqual(before);
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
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
