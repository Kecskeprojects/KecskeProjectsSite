import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import ResponseObject from "../../../models/ResponseObject";
import FileRouteTools from "../../../tools/files/FileRouteTools";
import UploadStore from "../../../utilities/UploadStore";

export default class UploadWindowDescription implements IWindowDescription {
  title: string;
  buttonText = "Upload";
  serviceFunction: (form: FormData) => Promise<ResponseObject>;

  inputArray: Array<IInputForEdit> = [
    {
      label: "Drop files here or anywhere on the folder's page, or",
      name: "files",
      inputType: InputTypes.DropArea,
      isRequired: true,
    },
  ];

  constructor(path: string) {
    this.title = `Upload to ${FileRouteTools.getName(path)}`;

    // The UploadStore sends them and tells what came of them, so the form has nothing to wait for
    this.serviceFunction = (form) => {
      const files = form.getAll("files") as Array<File>;
      UploadStore.add(files, path);
      return Promise.resolve(new ResponseObject({ content: files.length }));
    };
  }
}
