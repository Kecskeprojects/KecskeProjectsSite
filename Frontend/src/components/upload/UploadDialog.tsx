import { useSyncExternalStore, type JSX } from "react";
import InputTypesEnum from "../../enum/InputTypesEnum";
import type IUpload from "../../interface/upload/IUpload";
import type IUploadDialogProps from "../../interface/upload/IUploadDialogProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import FormatTools from "../../tools/FormatTools";
import UploadStore from "../../utilities/UploadStore";
import Button from "../Button";
import Dialog from "../Dialog";
import Icon from "../Icon";
import InputBase from "../input/InputBase";

// The files still to upload, and with a path the way to add some. They go on when it is closed
export default function UploadDialog(props: IUploadDialogProps): JSX.Element {
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);
  const title = props.path ? `Upload to ${FileRouteTools.getName(props.path)}` : "Uploads";

  function addPickedFiles(input: HTMLInputElement, targetPath: string): void {
    UploadStore.add(Array.from(input.files ?? []), targetPath);
    // Otherwise picking the same files again, after a failed upload, changes nothing
    input.value = "";
  }

  // FileDrop takes the files dropped here, as anywhere on the page
  function renderDropTarget(targetPath: string): JSX.Element {
    return (
      <div className="drop-target">
        <Icon name="upload" />
        <p className="drop-hint">Drop files here or anywhere on the folder's page, or</p>
        <InputBase
          className="file-button"
          inputType={InputTypesEnum.MultiFile}
          label="Choose files"
          name="files"
          editedItem={{}}
          updatedHandler={(_key, _value, input) => addPickedFiles(input, targetPath)}
        />
      </div>
    );
  }

  // The first one is on its way
  function renderUpload({ file, sentBytes }: IUpload, index: number): JSX.Element {
    const size = FormatTools.size(file.size);

    return (
      <li key={index} className="upload-row">
        <strong title={file.name}>{file.name}</strong>
        <small>
          {index === 0
            ? `${FormatTools.size(sentBytes)} of ${size} · ${FormatTools.share(sentBytes, file.size)}`
            : `Waiting · ${size}`}
        </small>
        {index === 0 ? (
          <progress className="meter" aria-label={file.name} value={sentBytes} max={file.size} />
        ) : (
          <></>
        )}
      </li>
    );
  }

  function renderUploads(): JSX.Element {
    if (uploads.length > 0) {
      return (
        <ul className="upload-list" aria-label="Uploads">
          {uploads.map(renderUpload)}
        </ul>
      );
    }

    return props.path ? <></> : <p>Nothing is being uploaded.</p>;
  }

  return (
    <Dialog label={title} onClose={props.onClose}>
      <div className="dialog-box">
        <h2>{title}</h2>
        {props.path ? renderDropTarget(props.path) : <></>}
        {renderUploads()}
        <footer>
          {uploads.length > 0 ? <Button onClick={UploadStore.cancelAll}>Cancel all</Button> : <></>}
          <Button onClick={props.onClose}>Close</Button>
        </footer>
      </div>
    </Dialog>
  );
}
