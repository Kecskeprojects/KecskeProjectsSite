import { useEffect, useState, useSyncExternalStore, type JSX } from "react";
import { useLocation } from "react-router-dom";
import Constants from "../../enum/Constants";
import type ISidebarFileDirectoryListProps from "../../interface/sidebar/ISidebarFileDirectoryListProps";
import type FileDirectoryData from "../../models/FileDirectoryData";
import FileService from "../../services/FileService";
import FileRouteTools from "../../tools/files/FileRouteTools";
import LogTools from "../../tools/LogTools";
import SortTools from "../../tools/SortTools";
import StyleTools from "../../tools/StyleTools";
import UploadStore from "../../utilities/UploadStore";
import SidebarFileDirectory from "./SidebarFileDirectory";

// What one file directory holds, by name. SidebarFileDirectory puts the next such list below the one that is open
export default function SidebarFileDirectoryList(props: ISidebarFileDirectoryListProps): JSX.Element {
  const currentPath = FileRouteTools.getFileDirectoryPath(useLocation().pathname);
  const [fileDirectories, setFileDirectories] = useState<Array<FileDirectoryData>>([]);
  const [showsAll, setShowsAll] = useState<boolean>(false);
  const changeCount = useSyncExternalStore(UploadStore.subscribe, () => UploadStore.getChangeCount(props.path));

  // Kept as long as the list is on the page, so going back up doesn't load it again. Only an upload does, for the item counts
  useEffect(() => {
    FileService.GetFileDirectories(props.path)
      .then((data) => setFileDirectories((current) => (data ? SortTools.sortByName(data) : current)))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [props.path, changeCount]);

  // The open one is always among them: past the limit, it takes the last place
  function getShownFileDirectories(): Array<FileDirectoryData> {
    if (showsAll) {
      return fileDirectories;
    }

    const firstOnes = fileDirectories.slice(0, Constants.SidebarFileDirectoryLimit);
    const openOne = fileDirectories.find((item) => FileRouteTools.isOnCurrentPath(item.Path, currentPath));
    if (!openOne || firstOnes.includes(openOne)) {
      return firstOnes;
    }

    return [...firstOnes.slice(0, -1), openOne];
  }

  function renderShowAllButton(): JSX.Element {
    if (fileDirectories.length <= Constants.SidebarFileDirectoryLimit) {
      return <></>;
    }

    return (
      <button type="button" className="side-more" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
        {showsAll ? "Show fewer" : `Show all ${fileDirectories.length} folders`}
      </button>
    );
  }

  if (fileDirectories.length === 0) {
    return <></>;
  }

  return (
    <div className={StyleTools.joinClasses("side-tree", showsAll && "long")}>
      {getShownFileDirectories().map((fileDirectory) => (
        <SidebarFileDirectory key={fileDirectory.Path} fileDirectory={fileDirectory} />
      ))}
      {renderShowAllButton()}
    </div>
  );
}
