export default interface IPermittedIpAddressJson {
  ipAddress: string;
  // Of the account that allowed it
  userName: string;
  // An ISO date in UTC, ending in "Z"
  expiresOnUtc: string;
}
