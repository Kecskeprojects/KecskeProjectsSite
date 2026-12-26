import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class AllowAddressWindowDescription implements IWindowDescription {
  title = "Another address";
  buttonText = "Allow the address";
  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToRDPWhitelist(form.get("passwordForAddress") as string, form.get("address") as string);

  inputArray: Array<IInputForEdit> = [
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
