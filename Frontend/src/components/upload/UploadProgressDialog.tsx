import { useSyncExternalStore, type JSX } from "react";
import type IUpload from "../../interface/upload/IUpload";
import type IUploadProgressDialogProps from "../../interface/upload/IUploadProgressDialogProps";
import FormatTools from "../../tools/FormatTools";
import UploadStore from "../../utilities/UploadStore";
import Button from "../Button";
import Dialog from "../Dialog";

export default function UploadProgressDialog(props: IUploadProgressDialogProps): JSX.Element {
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);

  // The first one is on its way
  function renderUpload({ file, sentBytes }: IUpload, index: number): JSX.Element {
    const size = FormatTools.formatSize(file.size);

    return (
      <li key={index} className="upload-row">
        <strong title={file.name}>{file.name}</strong>
        <small>
          {index === 0
            ? `${FormatTools.formatSize(sentBytes)} of ${size} · ${FormatTools.formatShare(sentBytes, file.size)}`
            : `Waiting · ${size}`}
        </small>
        {index === 0 ? <progress className="meter" aria-label={file.name} value={sentBytes} max={file.size} /> : null}
      </li>
    );
  }

  return (
    <Dialog label="Uploads" onClose={props.onClose}>
      {uploads.length > 0 ? (
        <>
          <ul className="upload-list" aria-label="Uploads">
            {uploads.map(renderUpload)}
          </ul>
          <footer>
            <Button onClick={UploadStore.cancelAll}>Cancel all</Button>
          </footer>
        </>
      ) : (
        <p>Nothing is being uploaded.</p>
      )}
    </Dialog>
  );
}
