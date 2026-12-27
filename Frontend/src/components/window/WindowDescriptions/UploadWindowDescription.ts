import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import ResponseObject from "../../../models/ResponseObject";
import FileRouteTools from "../../../tools/files/FileRouteTools";
import UploadStore from "../../../utilities/UploadStore";

export default class UploadWindowDescription implements IWindowDescription {
  private readonly path: string;

  // The UploadStore sends them and tells what came of them, so the form has nothing to wait for
  serviceFunction = (form: FormData): Promise<ResponseObject> => {
    const files = form.getAll("files") as Array<File>;
    UploadStore.add(files, this.path);
    return Promise.resolve(new ResponseObject({ content: files.length }));
  };

  constructor(path: string) {
    this.path = path;
  }

  getTitle(): string {
    return `Upload to ${FileRouteTools.getName(this.path)}`;
  }

  getButtonText(): string {
    return "Upload";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "Drop files here or anywhere, or",
        name: "files",
        inputType: InputTypes.DropArea,
        isRequired: true,
      },
    ];
  }
}
