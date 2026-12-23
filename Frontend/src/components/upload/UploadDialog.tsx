import { useRef, useSyncExternalStore, type ChangeEvent, type JSX } from "react";
import type IUploadDialogProps from "../../interface/upload/IUploadDialogProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import UploadStore from "../../utilities/UploadStore";
import Button from "../Button";
import Dialog from "../Dialog";
import Icon from "../Icon";
import UploadRow from "./UploadRow";

// The uploads, and with a path the way to add some. They go on when it is closed
export default function UploadDialog({ path, onClose }: IUploadDialogProps): JSX.Element {
  const picker = useRef<HTMLInputElement>(null);
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);
  const activeUploads = uploads.filter((upload) => UploadStore.isActive(upload));
  const title = path ? `Upload to ${FileRouteTools.getName(path)}` : "Uploads";

  function addPickedFiles(e: ChangeEvent<HTMLInputElement>, targetPath: string): void {
    UploadStore.add(Array.from(e.target.files ?? []), targetPath);
    // Otherwise picking the same files again, after a failed upload, changes nothing
    e.target.value = "";
  }

  // FileDrop takes the files dropped here, as anywhere on the page
  function renderDropTarget(targetPath: string): JSX.Element {
    return (
      <div className="drop-target">
        <Icon name="upload" />
        <p className="drop-hint">Drop files here or anywhere on the folder's page, or</p>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label="Files to upload"
          onChange={(e) => addPickedFiles(e, targetPath)}
        />
        <Button onClick={() => picker.current?.click()}>Choose files</Button>
      </div>
    );
  }

  function renderUploads(): JSX.Element {
    if (uploads.length === 0) {
      return <></>;
    }

    return (
      <ul className="upload-list" aria-label="Uploads">
        {uploads.map((upload) => (
          <UploadRow key={upload.id} upload={upload} />
        ))}
      </ul>
    );
  }

  return (
    <Dialog label={title} onClose={onClose}>
      <div className="dialog-box">
        <h2>{title}</h2>
        {path ? renderDropTarget(path) : <></>}
        {renderUploads()}
        <footer>
          {activeUploads.length > 1 ? <Button onClick={UploadStore.cancelAll}>Cancel all</Button> : <></>}
          <Button onClick={onClose}>Close</Button>
        </footer>
      </div>
    </Dialog>
  );
}
