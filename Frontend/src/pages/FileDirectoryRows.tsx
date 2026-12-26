import { useState, type JSX } from "react";
import { useSearchParams } from "react-router-dom";
import AdminPage from "../components/AdminPage";
import Button from "../components/Button";
import FileDirectoryRowDialog from "../components/FileDirectoryRowDialog";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import useCloseToList from "../hooks/useCloseToList";
import FileDirectoryService from "../services/FileDirectoryService";
import RoleService from "../services/RoleService";

export default function FileDirectoryRows(): JSX.Element {
  const [query] = useSearchParams();
  const closeToList = useCloseToList();
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const { data: rows, countChange } = useAdminPageData(FileDirectoryService.GetFileDirectoryRows);
  const { data: roles } = useAdminPageData(RoleService.GetRoles);
  const openRow = rows?.find((row) => row.Key === query.get(Constants.FileDirectoryQueryName));

  return (
    <AdminPage
      title="Shared folders"
      lead="Which folders are on the site, and who may open them."
      items={rows}
      emptyText="No folder is shared."
    >
      <Button variant="glow" onClick={() => setIsSharing(true)}>
        Share a folder
      </Button>
      {roles && isSharing ? (
        <FileDirectoryRowDialog roles={roles} onSave={countChange} onClose={() => setIsSharing(false)} />
      ) : (
        <></>
      )}
      {roles && openRow ? (
        <FileDirectoryRowDialog row={openRow} roles={roles} onSave={countChange} onClose={closeToList} />
      ) : (
        <></>
      )}
    </AdminPage>
  );
}
