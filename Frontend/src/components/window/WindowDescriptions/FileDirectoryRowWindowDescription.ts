import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowButton from "../../../interface/window/IWindowButton";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type FileDirectoryRowData from "../../../models/FileDirectoryRowData";
import type ResponseObject from "../../../models/ResponseObject";
import FileDirectoryService from "../../../services/FileDirectoryService";
import RoleTools from "../../../tools/RoleTools";

// Changes the roles of a shared folder, or removes it
export default class FileDirectoryRowWindowDescription implements IWindowDescription {
  private readonly row: FileDirectoryRowData;
  private readonly roles: Array<string>;

  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    FileDirectoryService.SaveFileDirectoryRow(this.row.Name, RoleTools.getSwitchedOnRoles(this.roles, form));

  constructor(row: FileDirectoryRowData, roles: Array<string>) {
    this.row = row;
    this.roles = roles;
  }

  getTitle(): string {
    return this.row.Name;
  }

  getLead(): string {
    return "Switch on the roles that may open it. With none, every account may.";
  }

  getButtonText(): string {
    return "Save the roles";
  }

  getInputArray(): Array<IInputForEdit> {
    return RoleTools.getInputs(this.roles, this.row.Roles);
  }

  getExtraButtons(): Array<IWindowButton> {
    return [
      {
        text: this.row.IsCategory ? "Stop sharing" : "Remove the restriction",
        warning: this.row.IsCategory
          ? `Nobody can open ${this.row.Name} any more, and its roles are lost. The files stay on the server.`
          : `After this, ${this.row.Name} is open to everyone who can open the folder it is in, and its roles are lost.`,
        serviceFunction: () => FileDirectoryService.RemoveFileDirectoryRow(this.row.Name),
      },
    ];
  }
}
