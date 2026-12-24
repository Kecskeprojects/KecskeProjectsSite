export default interface IWhitelistJson {
  // The one the request came from, whether it is allowed or not
  ownAddress?: string | null;
}
