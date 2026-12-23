import { useState, useSyncExternalStore, type JSX } from "react";
import type IUploadPillProps from "../../interface/upload/IUploadPillProps";
import FormatTools from "../../tools/FormatTools";
import UploadStore from "../../utilities/UploadStore";
import Icon from "../Icon";
import UploadDialog from "./UploadDialog";

// Shows on every page that files are being uploaded, with a meter for the one on its way, and opens the list of them
export default function UploadPill({ isInert }: IUploadPillProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);

  // The list stays open when the last one is through
  return (
    <>
      {uploads.length > 0 ? (
        <button type="button" className="upload-pill glass" inert={isInert} onClick={() => setIsOpen(true)}>
          <Icon name="upload" />
          Uploading {FormatTools.fileCount(uploads.length)}
          <progress
            className="meter"
            aria-hidden="true"
            value={uploads[0].sentBytes}
            max={Math.max(1, uploads[0].file.size)}
          />
        </button>
      ) : (
        <></>
      )}
      {isOpen ? <UploadDialog onClose={() => setIsOpen(false)} /> : <></>}
    </>
  );
}
