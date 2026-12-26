import RegistrationStatusEnum from "../enum/RegistrationStatusEnum";
import RoleEnum from "../enum/RoleEnum";
import type IUserAccountJson from "../interface/json/IUserAccountJson";
import type IListItem from "../interface/list/IListItem";
import FormatTools from "../tools/FormatTools";
import RouteTools from "../tools/RouteTools";

export default class UserAccountData implements IListItem {
  AccountId: number;
  Name: string;
  RegistrationStatus: number;
  RegistrationIpAddress?: string;
  CreatedOnUtc: Date;
  LastLoginOnUtc?: Date;
  Roles: Array<string>;
  StatusText: string;
  Key: string;
  Details: string;
  Address?: string;

  constructor(data: IUserAccountJson) {
    this.AccountId = data.accountId;
    this.Name = data.userName;
    this.RegistrationStatus = data.registrationStatus;
    this.RegistrationIpAddress = data.registrationIpAddress ?? undefined;
    this.CreatedOnUtc = new Date(data.createdOnUtc);
    this.LastLoginOnUtc = data.lastLoginOnUtc ? new Date(data.lastLoginOnUtc) : undefined;
    this.Roles = data.roles;
    this.StatusText = this.getStatusText();

    this.Key = String(data.accountId);
    this.Details = this.getDetails();
    // An admin's account is changed only in the database
    this.Address = data.roles.includes(RoleEnum.Admin) ? undefined : RouteTools.getAccountAddress(data.accountId);
  }

  private getStatusText(): string {
    switch (this.RegistrationStatus) {
      case RegistrationStatusEnum.Waiting:
        return "Waiting for approval";
      case RegistrationStatusEnum.Rejected:
        return "Rejected";
      default:
        return "Approved";
    }
  }

  private getDetails(): string {
    if (this.RegistrationStatus !== RegistrationStatusEnum.Approved) {
      return `${this.StatusText} · registered ${FormatTools.formatDate(this.CreatedOnUtc)}`;
    }

    return this.Roles.length > 0 ? this.Roles.join(" · ") : "No roles";
  }
}
