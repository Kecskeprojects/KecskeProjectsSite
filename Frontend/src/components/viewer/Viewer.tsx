import { useEffect, useSyncExternalStore, type JSX } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Constants from "../../enum/Constants";
import Themes from "../../enum/Themes";
import type IViewerProps from "../../interface/viewer/IViewerProps";
import type FileData from "../../models/FileData";
import FileRouteTools from "../../tools/files/FileRouteTools";
import ThemeStore from "../../utilities/ThemeStore";
import Dialog from "../Dialog";
import Icon from "../Icon";
import IconButton from "../IconButton";
import Thumb from "../list/Thumb";
import FilePreview from "./FilePreview";

// A file over its file directory's page, with the files before and after it in the list. The address names the file, so
// Back closes the viewer. Another file takes the place of the last one in the browser's history
export default function Viewer({ files, file }: IViewerProps): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { isFromList?: boolean } | null;
  const theme = useSyncExternalStore(ThemeStore.subscribe, ThemeStore.getSnapshot);

  const index = files.indexOf(file);
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = files.at(index + 1);
  const upNext = files.slice(index + 1, index + 1 + Constants.UpNextLength);
  const { details, detailsTitle, downloadAddress } = file.getRow();

  useEffect(() => {
    document.addEventListener("keydown", stepByKey);
    return () => document.removeEventListener("keydown", stepByKey);
  });

  // With another key an arrow is the browser's, such as Alt for Back. A key held down would load every file on the way
  function stepByKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
      return;
    }

    if (e.key === "ArrowLeft") {
      open(previous);
    } else if (e.key === "ArrowRight") {
      open(next);
    }
  }

  function getAddress(target: FileData): string {
    return FileRouteTools.getViewerAddress(target.FileDirectoryPath, target.Name);
  }

  function open(target: FileData | undefined): void {
    if (target) {
      void navigate(getAddress(target), { replace: true, state });
    }
  }

  // Back to the list it was opened from. A file opened by its address has no list before it
  function close(): void {
    if (state?.isFromList) {
      void navigate(-1);
    } else {
      void navigate(location.pathname, { replace: true });
    }
  }

  function renderNextFile(target: FileData): JSX.Element {
    const view = target.getCard();
    return (
      <Link key={target.Key} className="next-file" to={getAddress(target)} replace state={state}>
        <Thumb name={target.Name} view={view} />
        <div className="item-text">
          <h3 title={target.Name}>{target.Name}</h3>
          <p>{view.details.join(" · ")}</p>
        </div>
      </Link>
    );
  }

  // The key takes the list back to its top
  function renderUpNext(): JSX.Element {
    return (
      <>
        <h3 className="up-next-title">Up next</h3>
        <div key={file.Key} className="up-next">
          {upNext.map((target) => renderNextFile(target))}
        </div>
      </>
    );
  }

  // Dark in every theme, as a cinema is
  return (
    <Dialog className="viewer" label={file.Name} theme={theme.isLight ? Themes.Default.key : undefined} onClose={close}>
      <div className="viewer-stage">
        <FilePreview key={file.Key} file={file} />
        <aside className="viewer-side">
          <header>
            <h2>{file.Name}</h2>
            <IconButton icon="close" label="Close" onClick={close} />
          </header>
          <p title={detailsTitle}>{details.join(" · ")}</p>
          <p>{file.FileDirectoryPath}</p>
          <div className="viewer-buttons">
            <a className="button glow" href={downloadAddress} download={file.Name}>
              <Icon name="download" />
              Download
            </a>
            <IconButton icon="previous" label="Previous" isDisabled={!previous} onClick={() => open(previous)} />
            <IconButton icon="next" label="Next" isDisabled={!next} onClick={() => open(next)} />
          </div>
          {upNext.length > 0 ? renderUpNext() : <></>}
        </aside>
      </div>
    </Dialog>
  );
}
