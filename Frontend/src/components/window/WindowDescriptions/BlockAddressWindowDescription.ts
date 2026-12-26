import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class BlockAddressWindowDescription implements IWindowDescription {
  title = "Block an address";
  buttonText = "Block the address";
  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    SecurityService.AddToServerBlocklist(form.get("address") as string);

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
