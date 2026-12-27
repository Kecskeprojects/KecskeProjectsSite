import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import FileDirectoryService from "../../../services/FileDirectoryService";

// The backend would refuse to save its roles, so it can only be removed
export default class MissingFileDirectoryWindowDescription implements IWindowDescription {
  private readonly path: string;

  serviceFunction = (): Promise<ResponseObject> => FileDirectoryService.RemoveFileDirectoryRow(this.path);

  constructor(path: string) {
    this.path = path;
  }

  getTitle(): string {
    return this.path;
  }

  getLead(): string {
    return "It's no longer on the drive. If it was renamed, remove it here, and share it under its new name.";
  }

  getButtonText(): string {
    return "Remove from the list";
  }

  getInputArray(): Array<IInputForEdit> {
    return [];
  }
}
