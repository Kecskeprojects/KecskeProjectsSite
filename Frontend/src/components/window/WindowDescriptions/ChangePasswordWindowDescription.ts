import Constants from "../../../enum/Constants";
import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class ChangePasswordWindowDescription implements IWindowDescription {
  serviceFunction = AccountService.ChangePassword;

  getTitle(): string {
    return "Change your password";
  }

  getLead(): string {
    return "This signs you out in every other browser.";
  }

  getButtonText(): string {
    return "Change the password";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "Current password",
        name: "currentPasswordForChange",
        inputType: InputTypes.Password,
        isRequired: true,
        autoComplete: "current-password",
      },
      {
        label: "New password",
        name: "newPassword",
        inputType: InputTypes.Password,
        isRequired: true,
        minLength: Constants.MinPasswordLength,
        maxLength: Constants.MaxPasswordLength,
        autoComplete: "new-password",
      },
    ];
  }
}
