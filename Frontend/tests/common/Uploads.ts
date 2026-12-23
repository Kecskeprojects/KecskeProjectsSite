import { afterEach, beforeEach, vi } from "vitest";
import FileService from "../../src/services/FileService";
import LogTools from "../../src/tools/LogTools";
import UploadStore from "../../src/utilities/UploadStore";

interface ISentFile {
  name: string;
  path: string;
  reportProgress: (sentBytes: number) => void;
  signal: AbortSignal;
  // Saved unless the test says otherwise
  finish: (isSaved?: boolean) => void;
}

// The files the UploadStore has sent, in order. Each is on its way until the test finishes it or it is cancelled
export const sentFiles: Array<ISentFile> = [];

// Call once at the top of a test file that uploads without the backend. Every test starts with an empty UploadStore
export function setUpFakeUploads(): void {
  beforeEach(() => {
    vi.spyOn(FileService, "Upload").mockImplementation(
      (file, path, reportProgress, signal) =>
        new Promise((resolve) => {
          sentFiles.push({ name: file.name, path, reportProgress, signal, finish: (isSaved = true) => resolve(isSaved) });
          signal.addEventListener("abort", () => resolve(false));
        }),
    );
  });

  afterEach(async () => {
    vi.spyOn(LogTools, "setSuccessNotification").mockImplementation(() => {});
    UploadStore.cancelAll();
    await settleUploads();
    sentFiles.length = 0;
    vi.restoreAllMocks();
  });
}

// Waits until the UploadStore has taken note of what a file came to
export function settleUploads(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

export function fileOfSize(size: number, name: string): File {
  return new File([new Uint8Array(size)], name);
}
