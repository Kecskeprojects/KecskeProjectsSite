import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowButton from "../../../interface/window/IWindowButton";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type FileDirectoryRowData from "../../../models/FileDirectoryRowData";
import type ResponseObject from "../../../models/ResponseObject";
import FileDirectoryService from "../../../services/FileDirectoryService";
import RoleTools from "../../../tools/RoleTools";

// Shares a folder with the switched on roles, or changes those of a shared one, or removes it
export default class FileDirectoryRowWindowDescription implements IWindowDescription {
  title = "Share a folder";
  lead = "Switch on the roles that may open it. With none, every account may.";
  className = "role-window";
  buttonText = "Share the folder";
  serviceFunction: (form: FormData) => Promise<ResponseObject>;
  inputArray: Array<IInputForEdit>;
  extraButtons?: Array<IWindowButton>;

  // Without a row, the path is typed
  constructor(roles: Array<string>, row?: FileDirectoryRowData) {
    this.serviceFunction = (form) =>
      FileDirectoryService.SaveFileDirectoryRow(
        row?.Name ?? (form.get("path") as string).trim(),
        RoleTools.getSwitchedOnRoles(roles, form),
      );
    this.inputArray = RoleTools.getInputs(roles, row?.Roles);

    if (row) {
      this.describeRow(row);
    } else {
      this.inputArray.unshift({
        label: "Path, such as Videos/Private",
        name: "path",
        inputType: InputTypesEnum.Text,
        className: "wide",
        isRequired: true,
        autoComplete: "off",
      });
    }
  }

  private describeRow(row: FileDirectoryRowData): void {
    const remove = (): Promise<ResponseObject> => FileDirectoryService.RemoveFileDirectoryRow(row.Name);
    this.title = row.Name;

    // The backend would refuse to save it
    if (row.IsMissing) {
      this.lead = "It's no longer on the drive. If it was renamed, remove it here, and share it under its new name.";
      this.buttonText = "Remove from the list";
      this.serviceFunction = remove;
      this.inputArray = [];
      return;
    }

    this.buttonText = "Save the roles";
    this.extraButtons = [{ text: row.IsCategory ? "Stop sharing" : "Remove the restriction", serviceFunction: remove }];
  }
}
