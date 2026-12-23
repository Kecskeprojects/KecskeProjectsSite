import { useContext, useEffect, useState, useSyncExternalStore, type JSX } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import PageBanner from "../components/files/PageBanner";
import List from "../components/list/List";
import FileDrop from "../components/upload/FileDrop";
import UploadButton from "../components/upload/UploadButton";
import Viewer from "../components/viewer/Viewer";
import Constants from "../enum/Constants";
import SortOptions from "../enum/list/SortOptions";
import useListSettings from "../hooks/useListSettings";
import FileData from "../models/FileData";
import type FileDirectoryData from "../models/FileDirectoryData";
import FileService from "../services/FileService";
import FileRouteTools from "../tools/files/FileRouteTools";
import FormatTools from "../tools/FormatTools";
import LogTools from "../tools/LogTools";
import { CategoryContext } from "../utilities/Contexts";
import UploadStore from "../utilities/UploadStore";

// The page of one file directory, with the file directories and then the files in it, and the viewer over it while the address
// names a file. Layout makes it anew for each file directory
export default function FileDirectory(): JSX.Element {
  const path = FileRouteTools.getFileDirectoryPath(useLocation().pathname) ?? "";
  const [query] = useSearchParams();
  const category = useContext(CategoryContext)?.find((item) => item.Path === path);

  const [items, setItems] = useState<Array<FileDirectoryData | FileData>>();
  const [hasFailed, setHasFailed] = useState<boolean>(false);
  const changeCount = useSyncExternalStore(UploadStore.subscribe, () => UploadStore.getChangeCount(path));

  const settings = useListSettings("files", [SortOptions.CreatedOn, SortOptions.Name, SortOptions.Size]);
  const sortedItems = settings.sort(items);
  const files = sortedItems?.filter((item) => item instanceof FileData) ?? [];
  const openFile = files.find((file) => file.Name === query.get(Constants.FileQueryName));

  // Again after an upload. A request that failed gives nothing, and BaseService has told the user why
  useEffect(() => {
    Promise.all([FileService.GetFileDirectories(path), FileService.GetFiles(path)])
      .then(([fileDirectories, files]) => {
        if (fileDirectories && files) {
          setItems([...fileDirectories, ...files]);
        } else {
          setHasFailed(true);
        }
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [path, changeCount]);

  function describe(): string | undefined {
    if (!items) {
      return undefined;
    }

    const itemCount = FormatTools.itemCount(items.length);
    if (!category) {
      return itemCount;
    }

    return `${itemCount} · open to ${category.Roles.length > 0 ? category.Roles.join(", ") : "everyone"}`;
  }

  if (!items && hasFailed) {
    return (
      <>
        <PageBanner path={path} />
        <p className="empty">This folder can't be shown.</p>
      </>
    );
  }

  return (
    <>
      <PageBanner path={path} details={describe()}>
        <UploadButton path={path} />
      </PageBanner>
      <List settings={settings} items={sortedItems} emptyText="This folder is empty." />
      {openFile ? <Viewer files={files} file={openFile} /> : <></>}
      <FileDrop path={path} />
    </>
  );
}
