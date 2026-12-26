import { useContext, type JSX } from "react";
import type IFileDirectoryRowDialogProps from "../interface/IFileDirectoryRowDialogProps";
import { CategoryContext } from "../utilities/Contexts";
import EditWindowBase from "./window/EditWindowBase";
import FileDirectoryRowWindowDescription from "./window/WindowDescriptions/FileDirectoryRowWindowDescription";

export default function FileDirectoryRowDialog(props: IFileDirectoryRowDialogProps): JSX.Element {
  const { reloadCategories } = useContext(CategoryContext);

  function successHandler(): void {
    props.onSave();
    reloadCategories();
    props.onClose();
  }

  return (
    <EditWindowBase
      isDialog
      windowDescription={new FileDirectoryRowWindowDescription(props.roles, props.row)}
      onSuccess={successHandler}
      onClose={props.onClose}
    />
  );
}
