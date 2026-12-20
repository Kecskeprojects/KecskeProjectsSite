import type { JSX } from "react";
import { useLocation } from "react-router-dom";
import type ISidebarFileDirectoryProps from "../../interface/ISidebarFileDirectoryProps";
import FileRouteTools from "../../tools/FileRouteTools";
import SidebarFileDirectoryList from "./SidebarFileDirectoryList";
import SidebarItem from "./SidebarItem";

// One in the sidebar's tree. While the current page is this one or inside it, what it holds is listed below
export default function SidebarFileDirectory(props: ISidebarFileDirectoryProps): JSX.Element {
  const currentPath = FileRouteTools.getFileDirectoryPath(useLocation().pathname);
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
      {isOnCurrentPath ? <SidebarFileDirectoryList path={props.path} /> : <></>}
    </>
  );
}
