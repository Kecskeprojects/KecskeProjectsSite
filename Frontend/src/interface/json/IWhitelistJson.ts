import type IPermittedIpAddressJson from "./IPermittedIpAddressJson";

export default interface IWhitelistJson {
  // The one the request came from, whether it is allowed or not
  ownAddress?: string | null;
  // The next one to expire comes first
  addresses: Array<IPermittedIpAddressJson>;
}
