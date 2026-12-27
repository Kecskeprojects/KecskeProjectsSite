import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class BlockAddressWindowDescription implements IWindowDescription {
  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToServerBlocklist(form.get("address") as string);

  getTitle(): string {
    return "Block an address";
  }

  getButtonText(): string {
    return "Block the address";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "IPv4 address",
        name: "address",
        inputType: InputTypes.Text,
        isRequired: true,
        autoComplete: "off",
      },
    ];
  }
}
