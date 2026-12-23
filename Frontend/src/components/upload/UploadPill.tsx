import { useState, useSyncExternalStore, type JSX } from "react";
import type IUploadPillProps from "../../interface/upload/IUploadPillProps";
import FormatTools from "../../tools/FormatTools";
import UploadStore from "../../utilities/UploadStore";
import Icon from "../Icon";
import UploadDialog from "./UploadDialog";

// Shows on every page that files are being uploaded, and opens the list of them
export default function UploadPill({ isInert }: IUploadPillProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const uploads = useSyncExternalStore(UploadStore.subscribe, UploadStore.getSnapshot);
  const activeCount = uploads.filter((upload) => UploadStore.isActive(upload)).length;

  // Of all that were added together, so it only grows
  const sentBytes = uploads.reduce((sum, upload) => sum + upload.sentBytes, 0);
  const totalBytes = uploads.reduce((sum, upload) => sum + upload.file.size, 0);

  // The list stays open when the last one is through
  return (
    <>
      {activeCount > 0 ? (
        <button type="button" className="upload-pill glass" inert={isInert} onClick={() => setIsOpen(true)}>
          <Icon name="upload" />
          Uploading {FormatTools.fileCount(activeCount)} · {FormatTools.share(sentBytes, totalBytes)}
          <progress className="meter" aria-hidden="true" value={sentBytes} max={Math.max(1, totalBytes)} />
        </button>
      ) : (
        <></>
      )}
      {isOpen ? <UploadDialog onClose={() => setIsOpen(false)} /> : <></>}
    </>
  );
}
