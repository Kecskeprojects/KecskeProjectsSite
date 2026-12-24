import type IPermittedIpAddressJson from "../interface/json/IPermittedIpAddressJson";
import type IListItem from "../interface/list/IListItem";
import FormatTools from "../tools/FormatTools";

export default class PermittedIpAddressData implements IListItem {
  Name: string;
  Key: string;
  Details: string;
  CardDetails: string;
  Icon: IListItem["Icon"] = "address";

  constructor(data: IPermittedIpAddressJson) {
    const expiresOn = new Date(data.expiresOnUtc);
    // It stays in the list while somebody is connected from it
    const expiry = expiresOn > new Date() ? `Until ${FormatTools.dateTime(expiresOn)}` : "Time is up";

    this.Name = data.ipAddress;
    this.Key = data.ipAddress;
    this.Details = `${expiry} · by ${data.userName}`;
    this.CardDetails = this.Details;
  }

  getSortValue(): string {
    return this.Name;
  }
}
