import type IUpload from "../interface/upload/IUpload";
import FileService from "../services/FileService";
import FormatTools from "../tools/FormatTools";
import LogTools from "../tools/LogTools";

// The files still to upload, outside React, so they go on when the user changes pages. The first one is on its way, as one
// at a time is the least work for the server's drive.
// The methods React calls take this: void, so they can be passed on unbound
export default class UploadStore {
  private static uploads: ReadonlyArray<IUpload> = [];
  private static readonly listeners = new Set<() => void>();
  private static finishedCount = 0;
  private static current = new AbortController();

  static add(files: ReadonlyArray<File>, path: string): void {
    const isRunning = UploadStore.uploads.length > 0;
    UploadStore.setUploads([...UploadStore.uploads, ...files.map((file) => ({ file, path, sentBytes: 0 }))]);

    if (!isRunning && files.length > 0) {
      UploadStore.run().catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
    }
  }

  // The one on its way leaves the list once its request has ended
  static cancelAll(this: void): void {
    UploadStore.setUploads(UploadStore.uploads.slice(0, 1));
    UploadStore.current.abort();
  }

  // Goes up when all uploads are through, so the lists of files and file directories load again
  static getFinishedCount(this: void): number {
    return UploadStore.finishedCount;
  }

  // For useSyncExternalStore: a new array after every change, the same one otherwise
  static getSnapshot(this: void): ReadonlyArray<IUpload> {
    return UploadStore.uploads;
  }

  static subscribe(this: void, listener: () => void): () => void {
    UploadStore.listeners.add(listener);
    return () => UploadStore.listeners.delete(listener);
  }

  private static async run(): Promise<void> {
    let sentCount = 0;
    let savedCount = 0;

    while (UploadStore.uploads.length > 0) {
      const { file, path } = UploadStore.uploads[0];
      UploadStore.current = new AbortController();
      const setProgress = (sentBytes: number) =>
        UploadStore.setUploads([{ file, path, sentBytes }, ...UploadStore.uploads.slice(1)]);

      const isSaved = await FileService.Upload(file, path, setProgress, UploadStore.current.signal);
      sentCount += UploadStore.current.signal.aborted ? 0 : 1;
      savedCount += isSaved ? 1 : 0;
      UploadStore.setUploads(UploadStore.uploads.slice(1));
    }

    UploadStore.finishedCount += 1;
    UploadStore.notifyListeners();

    // Why the others failed has been shown
    if (savedCount > 0) {
      const all = FormatTools.fileCount(sentCount);
      LogTools.setSuccessNotification(`${savedCount < sentCount ? `${savedCount} of ${all}` : all} uploaded.`);
    }
  }

  // Closing the site ends them, so the browser asks first
  private static setUploads(uploads: ReadonlyArray<IUpload>): void {
    UploadStore.uploads = uploads;
    window.onbeforeunload = uploads.length > 0 ? (e) => e.preventDefault() : null;
    UploadStore.notifyListeners();
  }

  private static notifyListeners(): void {
    UploadStore.listeners.forEach((listener) => listener());
  }
}
