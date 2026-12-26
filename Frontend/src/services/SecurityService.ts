import type IBlockedIpAddressJson from "../interface/json/IBlockedIpAddressJson";
import type IRDPWhitelistJson from "../interface/json/IRDPWhitelistJson";
import BlockedIpAddressData from "../models/BlockedIpAddressData";
import RDPWhitelistData from "../models/RDPWhitelistData";
import type ResponseObject from "../models/ResponseObject";
import ConvertTools from "../tools/ConvertTools";
import BaseService from "./BaseService";

export default class SecurityService {
  static async GetRDPWhitelist(this: void): Promise<RDPWhitelistData | undefined> {
    const { content } = await BaseService.Get<IRDPWhitelistJson>("/Security/GetRDPWhitelist");
    return content && new RDPWhitelistData(content);
  }

  // Without an address the backend takes the one the request comes from
  static async AddToRDPWhitelist(currentPassword: string, address?: string): Promise<ResponseObject> {
    const form = new FormData();
    form.set("currentPassword", currentPassword);
    if (address) {
      form.set("address", address);
    }

    return BaseService.Post("/Security/AddToRDPWhitelist", null, form);
  }

  static async RemoveFromRDPWhitelist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromRDPWhitelist", { address });
  }

  static async GetServerBlocklist(this: void): Promise<Array<BlockedIpAddressData> | undefined> {
    const { content } = await BaseService.Get<Array<IBlockedIpAddressJson>>("/Security/GetServerBlocklist");
    return content && ConvertTools.ConvertListToType(BlockedIpAddressData, content);
  }

  static async AddToServerBlocklist(address: string, rejectedAccountId?: number): Promise<ResponseObject> {
    return BaseService.Post("/Security/AddToServerBlocklist", { address, rejectedAccountId });
  }

  static async RemoveFromServerBlocklist(address: string): Promise<ResponseObject> {
    return BaseService.Delete("/Security/RemoveFromServerBlocklist", { address });
  }
}
