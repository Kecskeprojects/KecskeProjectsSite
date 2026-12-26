import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import AccountService from "../../../services/AccountService";

export default class OwnSecretKeyWindowDescription implements IWindowDescription {
  title = "New secret key";
  lead = "It's what resets a forgotten password. Your old key stops working.";
  buttonText = "Make a new key";
  serviceFunction = AccountService.GenerateOwnSecretKey;

  inputArray: Array<IInputForEdit> = [
    {
      label: "Current password",
      name: "currentPasswordForSecretKey",
      inputType: InputTypesEnum.Password,
      isRequired: true,
      autoComplete: "current-password",
    },
  ];
}
