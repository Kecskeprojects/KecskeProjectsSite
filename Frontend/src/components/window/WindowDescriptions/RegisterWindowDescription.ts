import Constants from "../../../enum/Constants";
import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class RegisterWindowDescription implements IWindowDescription {
  title = "Join the library";
  lead =
    "An admin gives you the code, and lets your account in. You'll get a secret key; keep it, it resets your password.";
  buttonText = "Create account";
  serviceFunction = AccountService.Register;

  inputArray: Array<IInputForEdit>;

  constructor(inviteCode: string) {
    this.inputArray = [
      {
        label: "User name",
        name: "username",
        inputType: InputTypes.Text,
        isRequired: true,
        maxLength: Constants.MaxUserNameLength,
        autoComplete: "username",
      },
      {
        label: "Password",
        name: "password",
        inputType: InputTypes.Password,
        isRequired: true,
        minLength: Constants.MinPasswordLength,
        maxLength: Constants.MaxPasswordLength,
        autoComplete: "new-password",
      },
      {
        label: "Registration code",
        name: "registrationCode",
        inputType: InputTypes.Text,
        isRequired: true,
        autoComplete: "off",
        startValue: inviteCode,
      },
    ];
  }
}
