import Constants from "../../../enum/Constants";
import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class ResetPasswordWindowDescription implements IWindowDescription {
  serviceFunction = AccountService.ResetPassword;

  getTitle(): string {
    return "Forgot your password?";
  }

  getLead(): string {
    return "Your secret key sets a new one. You'll get a new key, as each works only once.";
  }

  getButtonText(): string {
    return "Set the new password";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "User name",
        name: "username",
        inputType: InputTypes.Text,
        isRequired: true,
        maxLength: Constants.MaxUserNameLength,
        autoComplete: "username",
      },
      {
        label: "Secret key",
        name: "secretKey",
        inputType: InputTypes.Text,
        isRequired: true,
        minLength: Constants.SecretKeyLength,
        maxLength: Constants.SecretKeyLength,
        autoComplete: "off",
      },
      {
        label: "New password",
        name: "password",
        inputType: InputTypes.Password,
        isRequired: true,
        minLength: Constants.MinPasswordLength,
        maxLength: Constants.MaxPasswordLength,
        autoComplete: "new-password",
      },
    ];
  }
}
