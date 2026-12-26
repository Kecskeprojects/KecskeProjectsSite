import { useEffect, useRef, useState, useSyncExternalStore, type JSX } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/sidebar/Sidebar";
import TopBar from "../components/TopBar";
import UploadPill from "../components/upload/UploadPill";
import Constants from "../enum/Constants";
import CategoryContextModel from "../models/CategoryContextModel";
import type FileDirectoryData from "../models/FileDirectoryData";
import FileDirectoryService from "../services/FileDirectoryService";
import LogTools from "../tools/LogTools";
import StyleTools from "../tools/StyleTools";
import { CategoryContext } from "../utilities/Contexts";
import UploadStore from "../utilities/UploadStore";

export default function Layout(): JSX.Element {
  const { pathname } = useLocation();
  const content = useRef<HTMLElement>(null);
  const [isFolded, setIsFolded] = useState<boolean>(() => localStorage.getItem(Constants.SidebarFoldedKey) === "true");
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [categories, setCategories] = useState<Array<FileDirectoryData>>();
  const [reloadCount, setReloadCount] = useState<number>(0);
  const finishedCount = useSyncExternalStore(UploadStore.subscribe, UploadStore.getFinishedCount);

  // Again after the uploads, for the item counts
  useEffect(() => {
    FileDirectoryService.GetCategories()
      .then((data) => setCategories((current) => data ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [finishedCount, reloadCount]);

  // Signing out ends the uploads
  useEffect(() => UploadStore.cancelAll, []);

  // In braces, as some browsers' scrollTo returns a promise, which React would take for a cleanup
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  function reloadCategories(): void {
    setReloadCount((count) => count + 1);
  }

  function toggleFold(): void {
    setIsFolded(!isFolded);
    localStorage.setItem(Constants.SidebarFoldedKey, String(!isFolded));
  }

  // The key makes a page anew for each address, so it never starts with the last one's list
  return (
    <CategoryContext.Provider value={new CategoryContextModel(categories, reloadCategories)}>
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
        <main ref={content} className="content" tabIndex={-1} inert={isDrawerOpen}>
          <Outlet key={pathname} />
        </main>
        <UploadPill isInert={isDrawerOpen} />
      </div>
    </CategoryContext.Provider>
  );
}
