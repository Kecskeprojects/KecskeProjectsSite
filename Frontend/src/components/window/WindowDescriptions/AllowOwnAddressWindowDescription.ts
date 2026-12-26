import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class AllowOwnAddressWindowDescription implements IWindowDescription {
  title = "Your address";
  buttonText = "Allow my address";
  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToRDPWhitelist(form.get("passwordForOwnAddress") as string);

  inputArray: Array<IInputForEdit>;

  // Without an address until it is loaded
  constructor(address?: string) {
    this.inputArray = [
      { label: "Address", name: "ownAddress", inputType: InputTypes.Information, startValue: address },
      {
        label: "Current password",
        name: "passwordForOwnAddress",
        inputType: InputTypes.Password,
        isRequired: true,
        autoComplete: "current-password",
      },
    ];
  }
}
