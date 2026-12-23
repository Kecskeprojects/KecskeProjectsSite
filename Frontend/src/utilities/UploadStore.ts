import UploadStatusEnum from "../enum/upload/UploadStatusEnum";
import type IUpload from "../interface/upload/IUpload";
import FileService from "../services/FileService";
import FileRouteTools from "../tools/files/FileRouteTools";
import FormatTools from "../tools/FormatTools";
import LogTools from "../tools/LogTools";

// The uploads, outside React, so they go on when the user changes pages. They go one after the other, which is the least
// work for the server's drive. The finished ones stay until the next ones start.
// The methods React calls take this: void, so they can be passed on unbound
export default class UploadStore {
  private static uploads: ReadonlyArray<IUpload> = [];
  private static readonly listeners = new Set<() => void>();
  private static lastId = 0;
  private static isRunning = false;
  private static current = new AbortController();
  // By a file directory's path: the files saved in it that its lists don't show yet, and how often that changed
  private static readonly savedCounts = new Map<string, number>();
  private static readonly changeCounts = new Map<string, number>();

  static add(files: ReadonlyArray<File>, path: string): void {
    if (files.length === 0) {
      return;
    }

    const added = files.map((file) => {
      UploadStore.lastId += 1;
      return { id: UploadStore.lastId, file, path, status: UploadStatusEnum.Waiting, sentBytes: 0 };
    });
    const others = UploadStore.uploads.some((upload) => UploadStore.isActive(upload)) ? UploadStore.uploads : [];
    UploadStore.setUploads([...others, ...added]);

    if (!UploadStore.isRunning) {
      UploadStore.run().catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
    }
  }

  static cancel(uploadId: number): void {
    UploadStore.cancelWhere((upload) => upload.id === uploadId);
  }

  static cancelAll(this: void): void {
    UploadStore.cancelWhere(() => true);
  }

  // Cancels everything and forgets what is finished, for the next one to log in
  static clear(): void {
    UploadStore.cancelAll();
    UploadStore.setUploads([]);
  }

  // Waiting or going up
  static isActive(this: void, upload: IUpload): boolean {
    return upload.status === UploadStatusEnum.Waiting || upload.status === UploadStatusEnum.Uploading;
  }

  // Goes up when a list of what is at this path is out of date, once all uploads to a file directory are through
  static getChangeCount(path: string): number {
    return UploadStore.changeCounts.get(path) ?? 0;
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
    UploadStore.isRunning = true;
    try {
      let next = UploadStore.findWaiting();
      while (next) {
        await UploadStore.send(next);
        next = UploadStore.findWaiting();
      }
    } finally {
      UploadStore.isRunning = false;
    }
  }

  private static findWaiting(): IUpload | undefined {
    return UploadStore.uploads.find((upload) => upload.status === UploadStatusEnum.Waiting);
  }

  private static async send({ id, file, path }: IUpload): Promise<void> {
    const { signal } = (UploadStore.current = new AbortController());
    const setProgress = (sentBytes: number) => UploadStore.change(id, { sentBytes });
    UploadStore.change(id, { status: UploadStatusEnum.Uploading });

    const error = await FileService.Upload(file, path, setProgress, signal).catch((caught: unknown) => {
      LogTools.DebugLog("[Error] Caught:", caught);
      return LogTools.UnexpectedError;
    });
    if (signal.aborted) {
      return;
    }

    if (error) {
      UploadStore.change(id, { status: UploadStatusEnum.Failed, error });
      LogTools.setErrorNotification(error);
    } else {
      UploadStore.change(id, { status: UploadStatusEnum.Done });
      UploadStore.savedCounts.set(path, (UploadStore.savedCounts.get(path) ?? 0) + 1);
    }

    UploadStore.reportSaved();
  }

  private static cancelWhere(isChosen: (upload: IUpload) => boolean): void {
    const cancelled = UploadStore.uploads.filter((upload) => UploadStore.isActive(upload) && isChosen(upload));
    if (cancelled.some((upload) => upload.status === UploadStatusEnum.Uploading)) {
      UploadStore.current.abort();
    }

    UploadStore.setUploads(UploadStore.uploads.filter((upload) => !cancelled.includes(upload)));
    UploadStore.reportSaved();
  }

  // For each file directory that no more files are on their way to. Its item count is in the list of the one it is in
  private static reportSaved(): void {
    for (const [path, count] of UploadStore.savedCounts) {
      if (UploadStore.uploads.some((upload) => upload.path === path && UploadStore.isActive(upload))) {
        continue;
      }

      UploadStore.savedCounts.delete(path);
      [path, FileRouteTools.getParentPath(path)].forEach((changed) =>
        UploadStore.changeCounts.set(changed, UploadStore.getChangeCount(changed) + 1),
      );
      UploadStore.notifyListeners();
      LogTools.setSuccessNotification(`${FormatTools.fileCount(count)} uploaded to ${FileRouteTools.getName(path)}.`);
    }
  }

  private static change(uploadId: number, changes: Partial<IUpload>): void {
    UploadStore.setUploads(
      UploadStore.uploads.map((upload) => (upload.id === uploadId ? { ...upload, ...changes } : upload)),
    );
  }

  // Closing the site ends them, so the browser asks first
  private static setUploads(uploads: ReadonlyArray<IUpload>): void {
    UploadStore.uploads = uploads;
    window.onbeforeunload = uploads.some((upload) => UploadStore.isActive(upload)) ? (e) => e.preventDefault() : null;
    UploadStore.notifyListeners();
  }

  private static notifyListeners(): void {
    UploadStore.listeners.forEach((listener) => listener());
  }
}
