import { useContext, useState, type JSX } from "react";
import { useSearchParams } from "react-router-dom";
import AdminPage from "../components/AdminPage";
import Button from "../components/Button";
import EditWindowBase from "../components/window/EditWindowBase";
import FileDirectoryRowWindowDescription from "../components/window/WindowDescriptions/FileDirectoryRowWindowDescription";
import MissingFileDirectoryWindowDescription from "../components/window/WindowDescriptions/MissingFileDirectoryWindowDescription";
import ShareFileDirectoryWindowDescription from "../components/window/WindowDescriptions/ShareFileDirectoryWindowDescription";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import useCloseToList from "../hooks/useCloseToList";
import FileDirectoryService from "../services/FileDirectoryService";
import RoleService from "../services/RoleService";
import { CategoryContext } from "../utilities/Contexts";

export default function FileDirectoryRows(): JSX.Element {
  const [query] = useSearchParams();
  const closeToList = useCloseToList();
  const { reloadCategories } = useContext(CategoryContext);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const { data: rows, countChange } = useAdminPageData(FileDirectoryService.GetFileDirectoryRows);
  const { data: roles } = useAdminPageData(RoleService.GetRoles);
  const openRow = rows?.find((row) => row.Key === query.get(Constants.FileDirectoryQueryName));

  function successHandler(): void {
    countChange();
    reloadCategories();
  }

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
        <EditWindowBase
          isDialog
          windowDescription={new ShareFileDirectoryWindowDescription(roles)}
          onSuccess={successHandler}
          onClose={() => setIsSharing(false)}
        />
      ) : null}
      {roles && openRow ? (
        <EditWindowBase
          isDialog
          windowDescription={
            openRow.IsMissing
              ? new MissingFileDirectoryWindowDescription(openRow.Name)
              : new FileDirectoryRowWindowDescription(openRow, roles)
          }
          onSuccess={successHandler}
          onClose={closeToList}
        />
      ) : null}
    </AdminPage>
  );
}
