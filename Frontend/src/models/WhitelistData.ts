import type IWhitelistJson from "../interface/json/IWhitelistJson";
import ConvertTools from "../tools/services/ConvertTools";
import PermittedIpAddressData from "./PermittedIpAddressData";

export default class WhitelistData {
  OwnAddress?: string;
  Addresses: Array<PermittedIpAddressData>;

  constructor(data: IWhitelistJson) {
    this.OwnAddress = data.ownAddress ?? undefined;
    this.Addresses = ConvertTools.ConvertListToType(PermittedIpAddressData, data.addresses);
  }
}
