import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class OwnSecretKeyWindowDescription implements IWindowDescription {
  serviceFunction = AccountService.GenerateOwnSecretKey;

  getTitle(): string {
    return "New secret key";
  }

  getLead(): string {
    return "It's what resets a forgotten password. Your old key stops working.";
  }

  getButtonText(): string {
    return "Make a new key";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "Current password",
        name: "currentPasswordForSecretKey",
        inputType: InputTypes.Password,
        isRequired: true,
        autoComplete: "current-password",
      },
    ];
  }
}
