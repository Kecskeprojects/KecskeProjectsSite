import type { JSX } from "react";
import useFileNavigation from "../../hooks/useFileNavigation";
import type IViewerProps from "../../interface/viewer/IViewerProps";
import Dialog from "../Dialog";
import FileDetails from "./FileDetails";
import FilePreview from "./FilePreview";
import UpNext from "./UpNext";

// A file over its file directory's page: the file itself, and beside it the details and the files after it. The address
// names the file, so Back closes the viewer. The keys start both parts anew with each file
export default function Viewer({ files, file }: IViewerProps): JSX.Element {
  const navigation = useFileNavigation(files, file);

  return (
    <Dialog className="viewer" label={file.Name} onClose={navigation.close}>
      <div className="viewer-stage">
        <FilePreview key={file.Key} file={file} />
        <aside className="viewer-side">
          <FileDetails file={file} navigation={navigation} />
          {navigation.upNext.length > 0 ? <UpNext key={file.Key} files={navigation.upNext} /> : <></>}
        </aside>
      </div>
    </Dialog>
  );
}
