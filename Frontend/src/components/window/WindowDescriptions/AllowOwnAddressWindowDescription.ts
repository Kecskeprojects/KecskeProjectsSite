import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class AllowOwnAddressWindowDescription implements IWindowDescription {
  private readonly address?: string;

  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToRDPWhitelist(form.get("passwordForOwnAddress") as string);

  // Without an address until it is loaded
  constructor(address?: string) {
    this.address = address;
  }

  getTitle(): string {
    return "Your address";
  }

  getButtonText(): string {
    return "Allow my address";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      { label: "Address", name: "ownAddress", inputType: InputTypes.Information, startValue: this.address },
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
