import type { JSX } from "react";
import { useLocation } from "react-router-dom";
import type ISidebarFileDirectoryProps from "../../interface/sidebar/ISidebarFileDirectoryProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import Icon from "../Icon";
import LetterTile from "../LetterTile";
import SidebarFileDirectoryList from "./SidebarFileDirectoryList";
import SidebarItem from "./SidebarItem";

// One in the sidebar's tree. While the current page is this one or inside it, what it holds is listed below
export default function SidebarFileDirectory({ fileDirectory }: ISidebarFileDirectoryProps): JSX.Element {
  const { Name: name, Path: path } = fileDirectory;
  const currentPath = FileRouteTools.getFileDirectoryPath(useLocation().pathname);
  const isOnCurrentPath = FileRouteTools.isOnCurrentPath(path, currentPath);

  return (
    <>
      <SidebarItem
        address={FileRouteTools.getPageAddress(path)}
        label={name}
        picture={fileDirectory.IsCategory ? <LetterTile className="side-art" name={name} /> : <Icon name="fileDirectory" />}
        count={fileDirectory.ItemCount}
        isCurrent={path === currentPath}
        isOnCurrentPath={isOnCurrentPath}
      />
      {isOnCurrentPath ? <SidebarFileDirectoryList path={path} /> : <></>}
    </>
  );
}
