import { useEffect, useRef, type JSX } from "react";
import type IFileDropProps from "../../interface/upload/IFileDropProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import FileTools from "../../tools/files/FileTools";
import LogTools from "../../tools/LogTools";
import UploadStore from "../../utilities/UploadStore";

// Uploads files dropped anywhere in the window, and shows where they go while they are dragged over it. The sign is a popover,
// so it lies above a dialog too
export default function FileDrop(props: IFileDropProps): JSX.Element {
  const sign = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;

    // Without this the browser would open a dropped file
    window.addEventListener("dragover", (e) => takeFiles(e, () => sign.current?.togglePopover(true)), { signal });

    window.addEventListener(
      "drop",
      (e) =>
        takeFiles(e, (data) => {
          sign.current?.togglePopover(false);
          const files = FileTools.getDroppedFiles(data);
          UploadStore.add(files, props.path);

          if (files.length < data.files.length) {
            LogTools.setErrorNotification("A folder can't be uploaded, only the files in it.");
          }
        }),
      { signal },
    );

    // Out of the window, or given up with Esc
    window.addEventListener("dragleave", (e) => e.relatedTarget === null && sign.current?.togglePopover(false), { signal });

    return () => listeners.abort();
  }, [props.path]);

  return (
    <div ref={sign} className="file-drop" popover="manual">
      <p>Drop to upload to {FileRouteTools.getName(props.path)}</p>
    </div>
  );
}

// Leaves alone a link or a picture dragged within the page
function takeFiles(e: DragEvent, handle: (data: DataTransfer) => void): void {
  if (e.dataTransfer?.types.includes("Files")) {
    e.preventDefault();
    handle(e.dataTransfer);
  }
}
