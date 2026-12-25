export default interface IBlockedIpAddressJson {
  ipAddress: string;
  // Of the admin who blocked it
  userName: string;
  // The rejected account that was registered from it, if any
  rejectedAccountId?: number | null;
  rejectedUserName?: string | null;
  // An ISO date in UTC, ending in "Z"
  createdOnUtc: string;
}
