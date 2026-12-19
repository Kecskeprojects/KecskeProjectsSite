import type { JSX } from "react";
import { useLocation } from "react-router-dom";
import type IFolderItemProps from "../../interface/IFolderItemProps";
import FileRouteTools from "../../tools/FileRouteTools";
import FolderTree from "./FolderTree";
import SidebarItem from "./SidebarItem";

// A category or a folder. While the current folder is this one or inside it, its own folders are listed below
export default function FolderItem(props: IFolderItemProps): JSX.Element {
  const currentPath = FileRouteTools.getFolderPath(useLocation().pathname);
  const isOnCurrentPath = FileRouteTools.isOnCurrentPath(props.path, currentPath);

  return (
    <>
      <SidebarItem
        address={FileRouteTools.getAddress(props.path)}
        label={props.name}
        picture={props.picture}
        isCurrent={props.path === currentPath}
        isOnCurrentPath={isOnCurrentPath}
      />
      {isOnCurrentPath ? <FolderTree path={props.path} /> : <></>}
    </>
  );
}
