import Constants from "../../../enum/Constants";
import InputTypes from "../../../enum/InputTypes";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class LoginWindowDescription implements IWindowDescription {
  title = "Welcome back";
  buttonText = "Sign in";
  serviceFunction = AccountService.Login;

  inputArray: Array<IInputForEdit> = [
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
      maxLength: Constants.MaxPasswordLength,
      autoComplete: "current-password",
    },
    {
      label: "Remember this device",
      name: "rememberMe",
      inputType: InputTypes.Checkbox,
    },
  ];
}
