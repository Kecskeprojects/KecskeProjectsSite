import Constants from "../../../enum/Constants";
import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class RegisterWindowDescription implements IWindowDescription {
  title = "Join the library";
  lead = "An admin lets new accounts in. You'll get a secret key; keep it, it resets your password.";
  buttonText = "Create account";
  serviceFunction = AccountService.Register;

  inputArray: Array<IInputForEdit> = [
    {
      label: "User name",
      name: "username",
      inputType: InputTypesEnum.Text,
      isRequired: true,
      maxLength: Constants.MaxUserNameLength,
      autoComplete: "username",
    },
    {
      label: "Password",
      name: "password",
      inputType: InputTypesEnum.Password,
      isRequired: true,
      minLength: Constants.MinPasswordLength,
      maxLength: Constants.MaxPasswordLength,
      autoComplete: "new-password",
    },
  ];
}
