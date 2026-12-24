import type IWhitelistJson from "../interface/json/IWhitelistJson";

export default class WhitelistData {
  OwnAddress?: string;

  constructor(data: IWhitelistJson) {
    this.OwnAddress = data.ownAddress ?? undefined;
  }
}
