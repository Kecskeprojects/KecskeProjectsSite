import { useState, useSyncExternalStore, type JSX } from "react";
import type IUploadPillProps from "../../interface/upload/IUploadPillProps";
import FormatTools from "../../tools/FormatTools";
import UploadStore from "../../utilities/UploadStore";
import Icon from "../Icon";
import UploadProgressDialog from "./UploadProgressDialog";

export default function UploadPill(props: IUploadPillProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);

  // The list stays open when the last one is through
  return (
    <>
      {uploads.length > 0 ? (
        <button type="button" className="upload-pill glass" inert={props.isInert} onClick={() => setIsOpen(true)}>
          <Icon name="upload" />
          Uploading {FormatTools.formatFileCount(uploads.length)}
          <progress className="meter" aria-hidden="true" value={uploads[0].sentBytes} max={uploads[0].file.size} />
        </button>
      ) : null}
      {isOpen ? <UploadProgressDialog onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}
