import { useContext, useEffect, useState, type JSX } from "react";
import { useLocation } from "react-router-dom";
import PageBanner from "../components/files/PageBanner";
import UploadButton from "../components/files/UploadButton";
import List from "../components/list/List";
import SortOptions from "../enum/list/SortOptions";
import useListSettings from "../hooks/useListSettings";
import type FileData from "../models/FileData";
import type FileDirectoryData from "../models/FileDirectoryData";
import FileService from "../services/FileService";
import FileRouteTools from "../tools/files/FileRouteTools";
import FormatTools from "../tools/FormatTools";
import LogTools from "../tools/LogTools";
import { CategoryContext } from "../utilities/Contexts";

// The page of one file directory, with the file directories and then the files in it. Layout makes it anew for each one
export default function FileDirectory(): JSX.Element {
  const path = FileRouteTools.getFileDirectoryPath(useLocation().pathname) ?? "";
  const category = useContext(CategoryContext)?.find((item) => item.Path === path);

  const [items, setItems] = useState<Array<FileDirectoryData | FileData>>();
  const [hasFailed, setHasFailed] = useState<boolean>(false);
  const [uploadCount, setUploadCount] = useState<number>(0);

  const settings = useListSettings("files", [SortOptions.CreatedOn, SortOptions.Name, SortOptions.Size]);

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
  }, [path, uploadCount]);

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
        <UploadButton path={path} onUploaded={() => setUploadCount((count) => count + 1)} />
      </PageBanner>
      <List settings={settings} items={settings.sort(items)} emptyText="This folder is empty." />
    </>
  );
}
