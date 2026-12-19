import { useEffect, useRef, useState, type JSX } from "react";
import { NavigationType, Outlet, useLocation, useNavigationType } from "react-router-dom";
import Sidebar from "../components/sidebar/Sidebar";
import Constants from "../enum/Constants";
import StorageTools from "../tools/StorageTools";
import StyleTools from "../tools/StyleTools";
import TopBar from "./TopBar";

// The frame around every page behind the login. The CSS decides by the window's width what of it shows, and in what form
export default function Layout(): JSX.Element {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const content = useRef<HTMLElement>(null);
  const [isFolded, setIsFolded] = useState<boolean>(() => StorageTools.read(Constants.SidebarFoldedKey) === "true");
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // A followed link starts at the top of its page; for Back, the browser restores the place
  useEffect(() => {
    if (navigationType !== NavigationType.Pop) {
      window.scrollTo(0, 0);
    }
  }, [pathname, navigationType]);

  function toggleFold(): void {
    setIsFolded(!isFolded);
    StorageTools.save(Constants.SidebarFoldedKey, String(!isFolded));
  }

  // While the drawer is open, the page can't be clicked or reached with Tab
  return (
    <div className={StyleTools.joinClasses("layout", isFolded && "folded")}>
      <button
        type="button"
        className="button glow skip-button"
        inert={isDrawerOpen}
        onClick={() => content.current?.focus()}
      >
        Skip to the page
      </button>
      <TopBar />
      <Sidebar
        isFolded={isFolded}
        onFoldClick={toggleFold}
        isDrawerOpen={isDrawerOpen}
        onDrawerToggle={setIsDrawerOpen}
      />
      <main ref={content} className="content App" tabIndex={-1} inert={isDrawerOpen}>
        <Outlet />
      </main>
    </div>
  );
}
