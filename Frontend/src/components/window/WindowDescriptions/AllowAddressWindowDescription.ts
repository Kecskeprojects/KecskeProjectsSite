import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import SecurityService from "../../../services/SecurityService";

export default class AllowAddressWindowDescription implements IWindowDescription {
  title = "Another address";
  buttonText = "Allow the address";
  serviceFunction = SecurityService.AddToRDPWhitelist;

  inputArray: Array<IInputForEdit> = [
    {
      label: "IPv4 address",
      name: "address",
      inputType: InputTypesEnum.Text,
      isRequired: true,
      autoComplete: "off",
    },
  ];
}
