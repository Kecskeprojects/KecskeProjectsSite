import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import SecurityService from "../../../services/SecurityService";

export default class AllowOwnAddressWindowDescription implements IWindowDescription {
  title = "Your address";
  buttonText = "Allow my address";
  serviceFunction = (): Promise<ResponseObject> => SecurityService.AddToRDPWhitelist();
  inputArray: Array<IInputForEdit> = [];
}
