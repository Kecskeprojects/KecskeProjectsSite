import Constants from "../../../enum/Constants";
import InputTypesEnum from "../../../enum/InputTypesEnum";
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
      maxLength: Constants.MaxPasswordLength,
      autoComplete: "current-password",
    },
    {
      // Keeps the login after the browser closes
      label: "Remember this device",
      name: "rememberMe",
      inputType: InputTypesEnum.Checkbox,
    },
  ];
}
