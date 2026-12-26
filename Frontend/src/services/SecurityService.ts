import type IBlockedIpAddressJson from "../interface/json/IBlockedIpAddressJson";
import type IRDPWhitelistJson from "../interface/json/IRDPWhitelistJson";
import BlockedIpAddressData from "../models/BlockedIpAddressData";
import RDPWhitelistData from "../models/RDPWhitelistData";
import type ResponseObject from "../models/ResponseObject";
import ConvertTools from "../tools/services/ConvertTools";
import BaseService from "./BaseService";

export default class SecurityService {
  static async GetRDPWhitelist(this: void): Promise<RDPWhitelistData | undefined> {
    const response = await BaseService.Get<IRDPWhitelistJson>("/Security/GetRDPWhitelist");
    return response.content ? new RDPWhitelistData(response.content) : undefined;
  }

  // Without an address the backend takes the one the request comes from
  static AddToRDPWhitelist(this: void, form?: FormData): Promise<ResponseObject> {
    const address = form?.get("address") as string | undefined;
    return BaseService.Post("/Security/AddToRDPWhitelist", { address });
  }

  static RemoveFromRDPWhitelist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromRDPWhitelist", { address });
  }

  static async GetServerBlocklist(this: void): Promise<Array<BlockedIpAddressData> | undefined> {
    const { content } = await BaseService.Get<Array<IBlockedIpAddressJson>>("/Security/GetServerBlocklist");
    return content && ConvertTools.ConvertListToType(BlockedIpAddressData, content);
  }

  static AddToServerBlocklist(address: string, rejectedAccountId?: number): Promise<ResponseObject> {
    return BaseService.Post("/Security/AddToServerBlocklist", { address, rejectedAccountId });
  }

  static RemoveFromServerBlocklist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromServerBlocklist", { address });
  }
}
