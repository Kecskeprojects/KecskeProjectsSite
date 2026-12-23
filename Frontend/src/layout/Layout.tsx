import { useEffect, useRef, useState, useSyncExternalStore, type JSX } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/sidebar/Sidebar";
import UploadPill from "../components/upload/UploadPill";
import Constants from "../enum/Constants";
import type FileDirectoryData from "../models/FileDirectoryData";
import FileService from "../services/FileService";
import LogTools from "../tools/LogTools";
import StorageTools from "../tools/StorageTools";
import StyleTools from "../tools/StyleTools";
import { CategoryContext } from "../utilities/Contexts";
import UploadStore from "../utilities/UploadStore";
import TopBar from "./TopBar";

// The frame around every page behind the login. The CSS decides by the window's width what of it shows, and in what form
export default function Layout(): JSX.Element {
  const { pathname } = useLocation();
  const content = useRef<HTMLElement>(null);
  const [isFolded, setIsFolded] = useState<boolean>(() => StorageTools.read(Constants.SidebarFoldedKey) === "true");
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [categories, setCategories] = useState<Array<FileDirectoryData>>();
  const finishedCount = useSyncExternalStore(UploadStore.subscribe, UploadStore.getFinishedCount);

  // For the sidebar and the pages alike. Again after the uploads, for the item counts
  useEffect(() => {
    FileService.GetCategories()
      .then((data) => setCategories((current) => data ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [finishedCount]);

  // Signing out ends the uploads. Not sooner than this, as the lists still on the page would load again
  useEffect(() => UploadStore.cancelAll, []);

  // Every page starts at its top. Not in short form: some browsers return a promise, which React would take for a cleanup
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  function toggleFold(): void {
    setIsFolded(!isFolded);
    StorageTools.save(Constants.SidebarFoldedKey, String(!isFolded));
  }

  // While the drawer is open, the page can't be clicked or reached with Tab. The key makes a page anew for each address,
  // so a file directory's page never starts with the last one's list
  return (
    <CategoryContext.Provider value={categories}>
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
