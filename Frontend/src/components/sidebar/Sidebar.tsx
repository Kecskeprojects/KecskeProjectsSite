import { useEffect, useRef, useState, type JSX } from "react";
import { useLocation } from "react-router-dom";
import ComponentRoleChecker from "../../auth/ComponentRoleChecker";
import Constants from "../../enum/Constants";
import RoleEnum from "../../enum/RoleEnum";
import type ISidebarProps from "../../interface/ISidebarProps";
import type CategoryData from "../../models/CategoryData";
import FileDirectoryService from "../../services/FileDirectoryService";
import LogTools from "../../tools/LogTools";
import HomeLink from "../HomeLink";
import Icon from "../Icon";
import IconButton from "../IconButton";
import LetterTile from "../LetterTile";
import AccountRow from "./AccountRow";
import SidebarFileDirectory from "./SidebarFileDirectory";
import SidebarItem from "./SidebarItem";
import ThemeMenu from "./ThemeMenu";

// One element in three forms, which the CSS picks: the full column, the rail, and the drawer over the page. The drawer is
// the sidebar opened as a popover, so the browser closes it on Esc and on a click beside it
export default function Sidebar(props: ISidebarProps): JSX.Element {
  const { pathname, key: locationKey } = useLocation();
  const [categories, setCategories] = useState<Array<CategoryData>>([]);
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    FileDirectoryService.GetCategories()
      .then((data) => setCategories(data))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, []);

  // A followed link closes the drawer
  useEffect(() => sidebar.current?.hidePopover(), [locationKey]);

  function toggleHandler(e: React.ToggleEvent<HTMLElement>): void {
    // React passes the theme list's event up to here as well
    if (e.target !== e.currentTarget) {
      return;
    }

    const isOpen = e.newState === "open";
    if (isOpen) {
      // On a phone there was nothing to scroll until now
      e.currentTarget.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    }

    props.onDrawerToggle(isOpen);
  }

  // Only one of the buttons shows: a wide window's folds the sidebar, a narrow one's opens and closes the drawer
  function renderHead(): JSX.Element {
    return (
      <div className="side-head">
        <HomeLink />
        <IconButton
          className="fold-button"
          icon={props.isFolded ? "unfold" : "fold"}
          label={props.isFolded ? "Unfold the sidebar" : "Fold the sidebar"}
          onClick={props.onFoldClick}
        />
        <IconButton
          className="drawer-button"
          icon={props.isDrawerOpen ? "close" : "unfold"}
          label={props.isDrawerOpen ? "Close the full sidebar" : "Open the full sidebar"}
          popoverTarget={Constants.SidebarId}
        />
      </div>
    );
  }

  function renderLibrary(): JSX.Element {
    return (
      <div className="side-scroll">
        <div className="side-label">Library</div>
        <SidebarItem address="/" label="Everything" picture={<Icon name="home" />} isCurrent={pathname === "/"} />
        {categories.map((category) => (
          <SidebarFileDirectory
            key={category.Path}
            path={category.Path}
            name={category.Name}
            picture={<LetterTile className="side-art" name={category.Name} />}
          />
        ))}
      </div>
    );
  }

  function renderManagement(): JSX.Element {
    return (
      <ComponentRoleChecker roles={[RoleEnum.Admin]}>
        <div className="side-fixed">
          <div className="side-label">Manage</div>
          <SidebarItem
            address={Constants.SecurityRoute}
            label="Security"
            picture={<Icon name="security" />}
            isCurrent={pathname === Constants.SecurityRoute}
          />
        </div>
      </ComponentRoleChecker>
    );
  }

  return (
    <aside
      ref={sidebar}
      id={Constants.SidebarId}
      className="sidebar"
      aria-label="Menu"
      popover="auto"
      onToggle={toggleHandler}
    >
      {renderHead()}
      <nav className="side-nav" aria-label="Pages">
        {renderLibrary()}
        {renderManagement()}
      </nav>
      <div className="side-foot">
        <ThemeMenu />
        <AccountRow />
      </div>
    </aside>
  );
}
