import RegistrationStatusEnum from "../enum/RegistrationStatusEnum";
import type IUserAccountJson from "../interface/json/IUserAccountJson";
import type IListItem from "../interface/list/IListItem";
import FormatTools from "../tools/FormatTools";

export default class UserAccountData implements IListItem {
  Name: string;
  Key: string;
  Details: string;
  CardDetails: string;

  constructor(data: IUserAccountJson) {
    this.Name = data.userName;
    this.Key = String(data.accountId);
    this.Details = UserAccountData.describe(data);
    this.CardDetails = this.Details;
  }

  getSortValue(): string {
    return this.Name;
  }

  private static describe(data: IUserAccountJson): string {
    const registration = `registered ${FormatTools.date(new Date(data.createdOnUtc))}`;

    switch (data.registrationStatus) {
      case RegistrationStatusEnum.Waiting:
        return `Waiting for approval · ${registration}`;
      case RegistrationStatusEnum.Rejected:
        return `Rejected · ${registration}`;
      default:
        return data.roles.length > 0 ? data.roles.join(" · ") : "No roles";
    }
  }
}
