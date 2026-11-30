import Constants from "../enum/Constants";
import type IAccountJson from "../interface/IAccountJson";
import type ResponseObject from "../models/ResponseObject";
import UserData from "../models/UserData";
import BaseService from "./BaseService";

export default class AccountService {
  static async GetLoggedInUser(): Promise<UserData> {
    const data = await BaseService.Get<IAccountJson>(Constants.GetUserStateEndpoint);
    return new UserData(data.content);
  }

  // this: void, because LoginWindowDescription passes it on as its serviceFunction: it uses no this, which the compiler
  // now holds it to
  static async Login(this: void, LoginData: FormData): Promise<UserData> {
    const data = await BaseService.Post<IAccountJson>(
      Constants.LoginEndpoint,
      null,
      LoginData
    );
    return new UserData(data.content);
  }

  static async Logout(): Promise<ResponseObject> {
    return BaseService.Post("/Account/Logout");
  }

  static async Register(RegisterData: FormData): Promise<ResponseObject<string>> {
    return BaseService.Post<string>("/Account/Register", null, RegisterData);
  }
}
