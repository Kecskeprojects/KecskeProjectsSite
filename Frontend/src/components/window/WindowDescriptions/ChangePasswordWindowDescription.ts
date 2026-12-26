import Constants from "../../../enum/Constants";
import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class ChangePasswordWindowDescription implements IWindowDescription {
  title = "Change your password";
  lead = "This signs you out in every other browser.";
  buttonText = "Change the password";
  serviceFunction = AccountService.ChangePassword;

  inputArray: Array<IInputForEdit> = [
    {
      label: "Current password",
      name: "currentPasswordForChange",
      inputType: InputTypesEnum.Password,
      isRequired: true,
      autoComplete: "current-password",
    },
    {
      label: "New password",
      name: "newPassword",
      inputType: InputTypesEnum.Password,
      isRequired: true,
      minLength: Constants.MinPasswordLength,
      maxLength: Constants.MaxPasswordLength,
      autoComplete: "new-password",
    },
  ];
}
