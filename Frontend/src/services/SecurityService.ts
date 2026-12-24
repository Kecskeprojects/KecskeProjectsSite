import type IWhitelistJson from "../interface/json/IWhitelistJson";
import type ResponseObject from "../models/ResponseObject";
import WhitelistData from "../models/WhitelistData";
import BaseService from "./BaseService";

export default class SecurityService {
  static async GetWhitelist(): Promise<WhitelistData | undefined> {
    const response = await BaseService.Get<IWhitelistJson>("/Security/GetWhitelist");
    return response.content ? new WhitelistData(response.content) : undefined;
  }

  // Without an address the backend takes the one the request comes from
  static AddToWhitelist(this: void, form?: FormData): Promise<ResponseObject> {
    const address = form?.get("address") as string | undefined;
    return BaseService.Post("/Security/AddToWhitelist", { address });
  }

  static RemoveFromWhitelist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromWhitelist", { address });
  }
}
