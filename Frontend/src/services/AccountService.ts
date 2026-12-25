import Constants from "../enum/Constants";
import type IAccountJson from "../interface/json/IAccountJson";
import type IUserAccountJson from "../interface/json/IUserAccountJson";
import type ResponseObject from "../models/ResponseObject";
import UserAccountData from "../models/UserAccountData";
import UserData from "../models/UserData";
import ConvertTools from "../tools/services/ConvertTools";
import BaseService from "./BaseService";

export default class AccountService {
  static async GetLoggedInUser(): Promise<UserData> {
    const data = await BaseService.Get<IAccountJson>(Constants.GetUserStateEndpoint);
    return new UserData(data.content);
  }

  // this: void here and below, because the window descriptions pass them on unbound
  static async Login(this: void, LoginData: FormData): Promise<UserData> {
    const data = await BaseService.Post<IAccountJson>(Constants.LoginEndpoint, null, LoginData);
    return new UserData(data.content);
  }

  static async Logout(): Promise<ResponseObject> {
    return BaseService.Post("/Account/Logout");
  }

  // The answer holds the account's secret key
  static async Register(this: void, RegisterData: FormData): Promise<ResponseObject<string>> {
    return BaseService.Post<string>("/Account/Register", null, RegisterData);
  }

  static async ResetPassword(this: void, ResetPasswordData: FormData): Promise<ResponseObject> {
    return BaseService.Put("/Account/ResetPassword", null, ResetPasswordData);
  }

  static async ChangePassword(this: void, ChangePasswordData: FormData): Promise<ResponseObject> {
    return BaseService.Put("/Account/ChangePassword", null, ChangePasswordData);
  }

  // Its content is the new key, as below
  static async GenerateOwnSecretKey(this: void, SecretKeyData: FormData): Promise<ResponseObject> {
    return BaseService.Put("/Account/GenerateOwnSecretKey", null, SecretKeyData);
  }

  static async GetUserAccounts(this: void): Promise<Array<UserAccountData> | undefined> {
    const { content } = await BaseService.Get<Array<IUserAccountJson>>("/Account/GetUsers");
    return content && ConvertTools.ConvertListToType(UserAccountData, content);
  }

  // Its content is the new key
  static GenerateNewSecretKey(accountId: number): Promise<ResponseObject> {
    return BaseService.Put(`/Account/GenerateNewSecretKey/${accountId}`);
  }

  static UpdateUserAccount(
    accountId: number,
    registrationStatus: number,
    roles: Array<string>,
  ): Promise<ResponseObject> {
    const form = new FormData();
    form.set("registrationStatus", String(registrationStatus));
    roles.forEach((role) => form.append("roles", role));

    return BaseService.Put(`/Account/UpdateAccount/${accountId}`, null, form);
  }
}
