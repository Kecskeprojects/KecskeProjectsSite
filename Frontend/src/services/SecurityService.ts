import type IBlockedIpAddressJson from "../interface/json/IBlockedIpAddressJson";
import type IWhitelistJson from "../interface/json/IWhitelistJson";
import BlockedIpAddressData from "../models/BlockedIpAddressData";
import type ResponseObject from "../models/ResponseObject";
import WhitelistData from "../models/WhitelistData";
import ConvertTools from "../tools/services/ConvertTools";
import BaseService from "./BaseService";

export default class SecurityService {
  static async GetWhitelist(this: void): Promise<WhitelistData | undefined> {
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

  static async GetBlocklist(this: void): Promise<Array<BlockedIpAddressData> | undefined> {
    const { content } = await BaseService.Get<Array<IBlockedIpAddressJson>>("/Security/GetBlocklist");
    return content && ConvertTools.ConvertListToType(BlockedIpAddressData, content);
  }

  static AddToBlocklist(address: string, rejectedAccountId?: number): Promise<ResponseObject> {
    return BaseService.Post("/Security/AddToBlocklist", { address, rejectedAccountId });
  }

  static RemoveFromBlocklist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromBlocklist", { address });
  }
}
