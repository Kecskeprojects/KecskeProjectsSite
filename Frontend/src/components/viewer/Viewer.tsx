import type { JSX } from "react";
import useFileNavigation from "../../hooks/useFileNavigation";
import type IViewerProps from "../../interface/viewer/IViewerProps";
import Dialog from "../Dialog";
import FileDetails from "./FileDetails";
import FilePreview from "./FilePreview";
import UpNext from "./UpNext";

// The keys start both parts anew with each file
export default function Viewer(props: IViewerProps): JSX.Element {
  const navigation = useFileNavigation(props.files, props.file);

  return (
    <Dialog isFrameless className="viewer" label={props.file.Name} onClose={navigation.close}>
      <div className="viewer-stage">
        <FilePreview key={props.file.Key} file={props.file} />
        <aside className="viewer-side">
          <FileDetails file={props.file} navigation={navigation} />
          {navigation.upNext.length > 0 ? <UpNext key={props.file.Key} files={navigation.upNext} /> : null}
        </aside>
      </div>
    </Dialog>
  );
}
