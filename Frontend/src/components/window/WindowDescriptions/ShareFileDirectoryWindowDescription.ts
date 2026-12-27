import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import FileDirectoryService from "../../../services/FileDirectoryService";
import RoleTools from "../../../tools/RoleTools";

export default class ShareFileDirectoryWindowDescription implements IWindowDescription {
  private readonly roles: Array<string>;

  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    FileDirectoryService.SaveFileDirectoryRow(
      (form.get("path") as string).trim(),
      RoleTools.getSwitchedOnRoles(this.roles, form),
    );

  constructor(roles: Array<string>) {
    this.roles = roles;
  }

  getTitle(): string {
    return "Share a folder";
  }

  getLead(): string {
    return "Switch on the roles that may open it. With none, every account may.";
  }

  getButtonText(): string {
    return "Share the folder";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "Path, such as Videos/Private",
        name: "path",
        inputType: InputTypes.Text,
        isRequired: true,
        autoComplete: "off",
      },
      ...RoleTools.getInputs(this.roles),
    ];
  }
}
