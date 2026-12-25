import Constants from "../enum/Constants";
import type IBlockedIpAddressJson from "../interface/json/IBlockedIpAddressJson";
import type IListItem from "../interface/list/IListItem";
import FormatTools from "../tools/FormatTools";

export default class BlockedIpAddressData implements IListItem {
  Name: string;
  Key: string;
  Details: string;
  CardDetails: string;
  Icon: IListItem["Icon"] = "address";
  // The rejected account's dialog
  Address?: string;

  constructor(data: IBlockedIpAddressJson) {
    this.Name = data.ipAddress;
    this.Key = data.ipAddress;
    this.Details = `${FormatTools.date(new Date(data.createdOnUtc))} · by ${data.userName}`;

    if (data.rejectedAccountId && data.rejectedUserName) {
      this.Details = `Rejected ${data.rejectedUserName} · ${this.Details}`;
      this.Address = `${Constants.UserAccountsRoute}?${Constants.AccountQueryName}=${data.rejectedAccountId}`;
    }

    this.CardDetails = this.Details;
  }

  getSortValue(): string {
    return this.Name;
  }
}
