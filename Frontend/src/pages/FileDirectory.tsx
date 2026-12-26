import { useContext, useEffect, useState, useSyncExternalStore, type JSX } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import Button from "../components/Button";
import Icon from "../components/Icon";
import List from "../components/list/List";
import PageBanner from "../components/PageBanner";
import FileDrop from "../components/upload/FileDrop";
import Viewer from "../components/viewer/Viewer";
import EditWindowBase from "../components/window/EditWindowBase";
import UploadWindowDescription from "../components/window/WindowDescriptions/UploadWindowDescription";
import Constants from "../enum/Constants";
import SortOptions from "../enum/list/SortOptions";
import useListSettings from "../hooks/useListSettings";
import type FileData from "../models/FileData";
import type FileDirectoryData from "../models/FileDirectoryData";
import FileService from "../services/FileService";
import FormatTools from "../tools/FormatTools";
import LogTools from "../tools/LogTools";
import { CategoryContext } from "../utilities/Contexts";
import UploadStore from "../utilities/UploadStore";

export default function FileDirectory(): JSX.Element {
  // Without the / an address may end in
  const path = useParams()["*"]?.replace(/\/$/, "") ?? "";
  const [query] = useSearchParams();
  const category = useContext(CategoryContext).categories?.find((item) => item.Path === path);

  const [fileDirectories, setFileDirectories] = useState<Array<FileDirectoryData>>();
  const [files, setFiles] = useState<Array<FileData>>();
  const [hasFailed, setHasFailed] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const finishedCount = useSyncExternalStore(UploadStore.subscribe, UploadStore.getFinishedCount);

  const settings = useListSettings("files", [SortOptions.CreatedOn, SortOptions.Name, SortOptions.Size]);
  const sortedFiles = settings.sort(files ?? []);
  const items = fileDirectories && files && [...settings.sort(fileDirectories), ...sortedFiles];
  const openFile = sortedFiles.find((file) => file.Name === query.get(Constants.FileQueryName));

  // A failed request gives nothing, and BaseService has told the user why
  useEffect(() => {
    Promise.all([FileService.GetFileDirectories(path), FileService.GetFiles(path)])
      .then(([loadedFileDirectories, loadedFiles]) => {
        if (loadedFileDirectories && loadedFiles) {
          setFileDirectories(loadedFileDirectories);
          setFiles(loadedFiles);
        } else {
          setHasFailed(true);
        }
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [path, finishedCount]);

  function describe(): string | undefined {
    if (!items) {
      return undefined;
    }

    const itemCount = FormatTools.formatItemCount(items.length);
    if (!category?.Roles) {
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
        <Button variant="glow" onClick={() => setIsUploading(true)}>
          <Icon name="upload" />
          Upload
        </Button>
      </PageBanner>
      <List settings={settings} items={items} emptyText="This folder is empty." />
      {openFile ? <Viewer files={sortedFiles} file={openFile} /> : null}
      {isUploading ? (
        <EditWindowBase
          isDialog
          windowDescription={new UploadWindowDescription(path)}
          onClose={() => setIsUploading(false)}
        />
      ) : null}
      <FileDrop path={path} onDrop={() => setIsUploading(false)} />
    </>
  );
}
