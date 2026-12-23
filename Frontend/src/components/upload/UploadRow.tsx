import type { JSX } from "react";
import UploadStatusEnum from "../../enum/upload/UploadStatusEnum";
import type IUploadRowProps from "../../interface/upload/IUploadRowProps";
import FormatTools from "../../tools/FormatTools";
import StyleTools from "../../tools/StyleTools";
import UploadStore from "../../utilities/UploadStore";
import IconButton from "../IconButton";

// One file of the uploads: where it goes, and how far it is
export default function UploadRow({ upload }: IUploadRowProps): JSX.Element {
  const { file, status, sentBytes } = upload;

  function describe(): string | undefined {
    switch (status) {
      case UploadStatusEnum.Waiting:
        return `Waiting · ${FormatTools.size(file.size)}`;
      case UploadStatusEnum.Uploading:
        return `${FormatTools.size(sentBytes)} of ${FormatTools.size(file.size)} · ${FormatTools.share(sentBytes, file.size)}`;
      case UploadStatusEnum.Failed:
        return upload.error;
      default:
        return `Uploaded · ${FormatTools.size(file.size)}`;
    }
  }

  return (
    <li className={StyleTools.joinClasses("upload-row", status)}>
      <div className="upload-text">
        <strong title={file.name}>{file.name}</strong>
        <small>
          {upload.path} · {describe()}
        </small>
        {status === UploadStatusEnum.Uploading ? (
          <progress className="meter" aria-label={file.name} value={sentBytes} max={Math.max(1, file.size)} />
        ) : (
          <></>
        )}
      </div>
      {UploadStore.isActive(upload) ? (
        <IconButton icon="close" label={`Cancel ${file.name}`} onClick={() => UploadStore.cancel(upload.id)} />
      ) : (
        <></>
      )}
    </li>
  );
}
