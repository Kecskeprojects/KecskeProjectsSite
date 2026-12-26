import type IRDPWhitelistJson from "../interface/json/IRDPWhitelistJson";
import ConvertTools from "../tools/services/ConvertTools";
import PermittedIpAddressData from "./PermittedIpAddressData";

export default class RDPWhitelistData {
  OwnAddress: string;
  Addresses: Array<PermittedIpAddressData>;

  constructor(data: IRDPWhitelistJson) {
    this.OwnAddress = data.ownAddress;
    this.Addresses = ConvertTools.ConvertListToType(PermittedIpAddressData, data.addresses);
  }
}
