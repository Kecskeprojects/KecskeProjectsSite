import type { JSX } from "react";
import AdminPage from "../components/AdminPage";
import useAdminPageData from "../hooks/useAdminPageData";
import FileService from "../services/FileService";

export default function FileDirectoryRows(): JSX.Element {
  const { data: rows } = useAdminPageData(FileService.GetFileDirectoryRows);

  return (
    <AdminPage
      title="Shared folders"
      lead="Which folders are on the site, and who may open them."
      items={rows}
      emptyText="No folder is shared."
    />
  );
}
