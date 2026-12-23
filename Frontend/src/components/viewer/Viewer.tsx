import { useSyncExternalStore, type JSX } from "react";
import Themes from "../../enum/Themes";
import useFileNavigation from "../../hooks/useFileNavigation";
import type IViewerProps from "../../interface/viewer/IViewerProps";
import ThemeStore from "../../utilities/ThemeStore";
import Dialog from "../Dialog";
import FileDetails from "./FileDetails";
import FilePreview from "./FilePreview";
import UpNext from "./UpNext";

// A file over its file directory's page: the file itself, and beside it the details and the files after it. The address
// names the file, so Back closes the viewer. The keys start both parts anew with each file
export default function Viewer({ files, file }: IViewerProps): JSX.Element {
  const navigation = useFileNavigation(files, file);
  const theme = useSyncExternalStore(ThemeStore.subscribe, ThemeStore.getSnapshot);

  // Dark in every theme, as a cinema is
  return (
    <Dialog
      className="viewer"
      label={file.Name}
      theme={theme.isLight ? Themes.Default.key : undefined}
      onClose={navigation.close}
    >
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
