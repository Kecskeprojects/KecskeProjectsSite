import { useContext, type JSX } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AdminPage from "../components/AdminPage";
import Button from "../components/Button";
import EditWindowBase from "../components/window/EditWindowBase";
import FileDirectoryRowWindowDescription from "../components/window/WindowDescriptions/FileDirectoryRowWindowDescription";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import useCloseToList from "../hooks/useCloseToList";
import ResponseObject from "../models/ResponseObject";
import FileService from "../services/FileService";
import RoleService from "../services/RoleService";
import { CategoryContext } from "../utilities/Contexts";

export default function FileDirectoryRows(): JSX.Element {
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const close = useCloseToList();
  const { reloadCategories } = useContext(CategoryContext);
  const { data: rows, countChange } = useAdminPageData(FileService.GetFileDirectoryRows);
  const { data: roles } = useAdminPageData(RoleService.GetRoles);

  // Empty for a folder still to share
  const openPath = query.get(Constants.FileDirectoryQueryName);
  const openRow = rows?.find((row) => row.Key === openPath);

  function handleResponse(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      countChange(response);
      reloadCategories?.();
      close();
    }
  }

  function renderDialog(allRoles: Array<string>): JSX.Element {
    return (
      <EditWindowBase
        isDialog
        windowDescription={new FileDirectoryRowWindowDescription(allRoles, openRow)}
        responseHandler={handleResponse}
        onClose={close}
      />
    );
  }

  return (
    <AdminPage
      title="Shared folders"
      lead="Which folders are on the site, and who may open them."
      items={rows}
      emptyText="No folder is shared."
    >
      <Button
        variant="glow"
        onClick={() => void navigate(`?${Constants.FileDirectoryQueryName}=`, { state: { isFromList: true } })}
      >
        Share a folder
      </Button>
      {roles && (openPath === "" || openRow) ? renderDialog(roles) : <></>}
    </AdminPage>
  );
}
