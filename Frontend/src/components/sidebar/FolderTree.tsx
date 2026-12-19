import { useEffect, useState, type JSX } from "react";
import { useLocation } from "react-router-dom";
import Constants from "../../enum/Constants";
import type IFolderTreeProps from "../../interface/IFolderTreeProps";
import type DirectoryData from "../../models/DirectoryData";
import FileService from "../../services/FileService";
import FileRouteTools from "../../tools/FileRouteTools";
import LogTools from "../../tools/LogTools";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import FolderItem from "./FolderItem";

// The folders inside one folder: a level of the tree. FolderItem puts the next level below the one that is open
export default function FolderTree(props: IFolderTreeProps): JSX.Element {
  const currentPath = FileRouteTools.getFolderPath(useLocation().pathname);
  const [folders, setFolders] = useState<Array<DirectoryData>>([]);
  const [showsAll, setShowsAll] = useState<boolean>(false);

  // Kept as long as the level is on the page, so going back up doesn't load it again
  useEffect(() => {
    FileService.GetDirectoryData(props.path)
      .then((data) => setFolders(data))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [props.path]);

  // The open folder is always among them: past the limit, it takes the last place
  function getShownFolders(): Array<DirectoryData> {
    if (showsAll) {
      return folders;
    }

    const firstFolders = folders.slice(0, Constants.SidebarFolderLimit);
    const openFolder = folders.find((folder) => FileRouteTools.isOnCurrentPath(folder.SubPath, currentPath));
    return openFolder && !firstFolders.includes(openFolder) ? [...firstFolders.slice(0, -1), openFolder] : firstFolders;
  }

  function renderFolder(folder: DirectoryData): JSX.Element {
    return (
      <FolderItem key={folder.SubPath} path={folder.SubPath} name={folder.Name} picture={<Icon name="folder" />} />
    );
  }

  function renderShowAllButton(): JSX.Element {
    if (folders.length <= Constants.SidebarFolderLimit) {
      return <></>;
    }

    return (
      <button type="button" className="side-more" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
        {showsAll ? "Show fewer" : `Show all ${folders.length} folders`}
      </button>
    );
  }

  if (folders.length === 0) {
    return <></>;
  }

  return (
    <div className={StyleTools.joinClasses("side-tree", showsAll && "long")}>
      {getShownFolders().map((folder) => renderFolder(folder))}
      {renderShowAllButton()}
    </div>
  );
}
