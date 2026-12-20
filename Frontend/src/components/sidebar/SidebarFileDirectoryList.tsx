import { useEffect, useState, type JSX } from "react";
import { useLocation } from "react-router-dom";
import Constants from "../../enum/Constants";
import type ISidebarFileDirectoryListProps from "../../interface/ISidebarFileDirectoryListProps";
import type FileDirectoryData from "../../models/FileDirectoryData";
import FileService from "../../services/FileService";
import FileRouteTools from "../../tools/FileRouteTools";
import LogTools from "../../tools/LogTools";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import SidebarFileDirectory from "./SidebarFileDirectory";

// What one file directory holds, by name. SidebarFileDirectory puts the next such list below the one that is open
export default function SidebarFileDirectoryList(props: ISidebarFileDirectoryListProps): JSX.Element {
  const currentPath = FileRouteTools.getFileDirectoryPath(useLocation().pathname);
  const [fileDirectories, setFileDirectories] = useState<Array<FileDirectoryData>>([]);
  const [showsAll, setShowsAll] = useState<boolean>(false);

  // Kept as long as the list is on the page, so going back up doesn't load it again
  useEffect(() => {
    FileService.GetFileDirectories(props.path)
      .then((data) => setFileDirectories(data))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [props.path]);

  // The open one is always among them: past the limit, it takes the last place
  function getShownFileDirectories(): Array<FileDirectoryData> {
    if (showsAll) {
      return fileDirectories;
    }

    const firstOnes = fileDirectories.slice(0, Constants.SidebarFileDirectoryLimit);
    const openOne = fileDirectories.find((item) => FileRouteTools.isOnCurrentPath(item.SubPath, currentPath));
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
        <SidebarFileDirectory
          key={fileDirectory.SubPath}
          path={fileDirectory.SubPath}
          name={fileDirectory.Name}
          picture={<Icon name="fileDirectory" />}
        />
      ))}
      {renderShowAllButton()}
    </div>
  );
}
