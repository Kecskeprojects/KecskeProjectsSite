import type IPermittedIpAddressJson from "./IPermittedIpAddressJson";

export default interface IRDPWhitelistJson {
  // The one the request came from, whether it is allowed or not
  ownAddress: string;
  // The next one to expire comes first
  addresses: Array<IPermittedIpAddressJson>;
}
