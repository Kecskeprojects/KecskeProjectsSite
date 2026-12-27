import { useContext, useEffect, useRef, type JSX } from "react";
import { useLocation, useMatch } from "react-router-dom";
import ComponentRoleChecker from "../../auth/ComponentRoleChecker";
import Constants from "../../enum/Constants";
import RoleEnum from "../../enum/RoleEnum";
import { CategoryContext } from "../../utilities/Contexts";
import HomeLink from "../HomeLink";
import Icon from "../Icon";
import IconButton from "../IconButton";
import AccountRow from "./AccountRow";
import SidebarFileDirectory from "./SidebarFileDirectory";
import SidebarItem from "./SidebarItem";
import ThemeMenu from "./ThemeMenu";
import UserAccountsItem from "./UserAccountsItem";

// The CSS picks its form: the full column, the rail, or the drawer, which is the sidebar opened as a popover
export default function Sidebar(props: {
  isFolded: boolean;
  onFoldClick: () => void;
  isDrawerOpen: boolean;
  // The browser opened or closed the drawer
  onDrawerToggle: (isOpen: boolean) => void;
}): JSX.Element {
  const { pathname, key: locationKey } = useLocation();
  const isAtCategories = useMatch(Constants.FileBaseRoute) !== null;
  const { categories } = useContext(CategoryContext);
  const sidebar = useRef<HTMLElement>(null);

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
      <div className="sidebar-head">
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
      <div className="sidebar-scroll">
        <div className="sidebar-label">Library</div>
        <SidebarItem
          address={Constants.FileBaseRoute}
          label="Categories"
          picture={<Icon name="home" />}
          isCurrent={isAtCategories}
        />
        {categories?.map((category) => (
          <SidebarFileDirectory key={category.Path} fileDirectory={category} />
        ))}
      </div>
    );
  }

  function renderManagement(): JSX.Element {
    return (
      <ComponentRoleChecker roles={[RoleEnum.Admin]}>
        <div className="sidebar-fixed">
          <div className="sidebar-label">Manage</div>
          <UserAccountsItem />
          <SidebarItem
            address={Constants.FileDirectoryRowsRoute}
            label="Shared folders"
            picture={<Icon name="fileDirectoryRows" />}
            isCurrent={pathname === Constants.FileDirectoryRowsRoute}
          />
          <SidebarItem
            address={Constants.RDPWhitelistRoute}
            label="Firewall"
            picture={<Icon name="firewall" />}
            isCurrent={pathname === Constants.RDPWhitelistRoute || pathname === Constants.ServerBlocklistRoute}
          />
          <SidebarItem
            address={Constants.FundsRoute}
            label="Funds"
            picture={<Icon name="funds" />}
            isCurrent={pathname === Constants.FundsRoute}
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
      <nav className="sidebar-nav" aria-label="Pages">
        {renderLibrary()}
        {renderManagement()}
      </nav>
      <div className="sidebar-foot">
        <ThemeMenu />
        <AccountRow />
      </div>
    </aside>
  );
}
