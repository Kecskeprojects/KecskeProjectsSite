import Constants from "../enum/Constants";
import type IAccountJson from "../interface/json/IAccountJson";
import type IUserAccountJson from "../interface/json/IUserAccountJson";
import type ResponseObject from "../models/ResponseObject";
import UserAccountData from "../models/UserAccountData";
import UserData from "../models/UserData";
import ConvertTools from "../tools/ConvertTools";
import BaseService from "./BaseService";

export default class AccountService {
  static async GetLoggedInUser(): Promise<UserData> {
    const { content } = await BaseService.Get<IAccountJson>(Constants.GetUserStateEndpoint);
    return new UserData(content);
  }

  // this: void here and below, because the window descriptions pass them on unbound
  static async Login(this: void, LoginData: FormData): Promise<ResponseObject<IAccountJson>> {
    return BaseService.Post<IAccountJson>(Constants.LoginEndpoint, null, LoginData);
  }

  static async Logout(): Promise<ResponseObject> {
    return BaseService.Post("/Account/Logout");
  }

  // The answer holds the account's secret key
  static async Register(this: void, RegisterData: FormData): Promise<ResponseObject<string>> {
    return BaseService.Post<string>("/Account/Register", null, RegisterData);
  }

  // The answer holds a new secret key, as each works only once
  static async ResetPassword(this: void, ResetPasswordData: FormData): Promise<ResponseObject<string>> {
    return BaseService.Put<string>("/Account/ResetPassword", null, ResetPasswordData);
  }

  static async ChangePassword(this: void, ChangePasswordData: FormData): Promise<ResponseObject> {
    return BaseService.Put("/Account/ChangePassword", null, ChangePasswordData);
  }

  static async GenerateOwnSecretKey(this: void, SecretKeyData: FormData): Promise<ResponseObject<string>> {
    return BaseService.Put<string>("/Account/GenerateOwnSecretKey", null, SecretKeyData);
  }

  static async GetUsers(this: void): Promise<Array<UserAccountData> | undefined> {
    const { content } = await BaseService.Get<Array<IUserAccountJson>>("/Account/GetUsers");
    return content && ConvertTools.ConvertListToType(UserAccountData, content);
  }

  static async GenerateNewSecretKey(accountId: number): Promise<ResponseObject<string>> {
    return BaseService.Put<string>(`/Account/GenerateNewSecretKey/${accountId}`);
  }

  static async UpdateAccount(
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
