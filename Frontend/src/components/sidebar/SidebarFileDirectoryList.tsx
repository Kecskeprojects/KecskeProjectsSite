import { useEffect, useState, useSyncExternalStore, type JSX } from "react";
import { useParams } from "react-router-dom";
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

export default function SidebarFileDirectoryList(props: ISidebarFileDirectoryListProps): JSX.Element | null {
  const currentPath = useParams()["*"];
  const [fileDirectories, setFileDirectories] = useState<Array<FileDirectoryData>>([]);
  const [showsAll, setShowsAll] = useState<boolean>(false);
  const finishedCount = useSyncExternalStore(UploadStore.subscribe, UploadStore.getFinishedCount);

  // Again only after uploads, for the item counts
  useEffect(() => {
    FileService.GetFileDirectories(props.path)
      .then((data) => setFileDirectories((current) => (data ? SortTools.sortByName(data) : current)))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [props.path, finishedCount]);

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

  function renderShowAllButton(): JSX.Element | null {
    if (fileDirectories.length <= Constants.SidebarFileDirectoryLimit) {
      return null;
    }

    return (
      <button type="button" className="show-all-button" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
        {showsAll ? "Show fewer" : `Show all ${fileDirectories.length} folders`}
      </button>
    );
  }

  if (fileDirectories.length === 0) {
    return null;
  }

  return (
    <div className={StyleTools.joinClasses("sidebar-file-directory-list", showsAll && "long")}>
      {getShownFileDirectories().map((fileDirectory) => (
        <SidebarFileDirectory key={fileDirectory.Path} fileDirectory={fileDirectory} />
      ))}
      {renderShowAllButton()}
    </div>
  );
}
