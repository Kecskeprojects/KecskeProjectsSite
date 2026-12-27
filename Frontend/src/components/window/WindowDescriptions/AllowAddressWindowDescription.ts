import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class AllowAddressWindowDescription implements IWindowDescription {
  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToRDPWhitelist(form.get("passwordForAddress") as string, form.get("address") as string);

  getTitle(): string {
    return "Another address";
  }

  getButtonText(): string {
    return "Allow the address";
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
      {
        label: "Current password",
        name: "passwordForAddress",
        inputType: InputTypes.Password,
        isRequired: true,
        autoComplete: "current-password",
      },
    ];
  }
}
