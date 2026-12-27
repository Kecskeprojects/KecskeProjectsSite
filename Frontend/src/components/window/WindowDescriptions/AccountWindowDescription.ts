import InputTypes from "../../../enum/InputTypes";
import RegistrationStatusEnum from "../../../enum/RegistrationStatusEnum";
import RoleEnum from "../../../enum/RoleEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowButton from "../../../interface/window/IWindowButton";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import type UserAccountData from "../../../models/UserAccountData";
import AccountService from "../../../services/AccountService";
import SecurityService from "../../../services/SecurityService";
import FormatTools from "../../../tools/FormatTools";
import RoleTools from "../../../tools/RoleTools";

// Approves the account with the switched on roles, or rejects it, also with its address blocked
export default class AccountWindowDescription implements IWindowDescription {
  private readonly account: UserAccountData;
  private readonly roles: Array<string>;

  serviceFunction = (form: FormData): Promise<ResponseObject> =>
    AccountService.UpdateAccount(
      this.account.AccountId,
      RegistrationStatusEnum.Approved,
      RoleTools.getSwitchedOnRoles(this.roles, form),
    );

  constructor(account: UserAccountData, roles: Array<string>) {
    this.account = account;
    // The backend would refuse the Admin role, which is given only in the database
    this.roles = roles.filter((role) => role !== RoleEnum.Admin);
  }

  getTitle(): string {
    return this.account.Name;
  }

  getLead(): string {
    return "Switch on the roles it should have.";
  }

  getButtonText(): string {
    return this.account.RegistrationStatus === RegistrationStatusEnum.Approved ? "Save the roles" : "Approve";
  }

  getInputArray(): Array<IInputForEdit> {
    const lastLogin = this.account.LastLoginOnUtc;
    return [
      { label: "Status", name: "status", inputType: InputTypes.Information, startValue: this.account.StatusText },
      {
        label: "Registered",
        name: "registered",
        inputType: InputTypes.Information,
        startValue: FormatTools.formatDateTime(this.account.CreatedOnUtc),
      },
      {
        label: "From",
        name: "registrationIpAddress",
        inputType: InputTypes.Information,
        startValue: this.account.RegistrationIpAddress ?? "Not known",
      },
      {
        label: "Last login",
        name: "lastLogin",
        inputType: InputTypes.Information,
        startValue: lastLogin ? FormatTools.formatDateTime(lastLogin) : "Never",
      },
      ...RoleTools.getInputs(this.roles, this.account.Roles),
    ];
  }

  getExtraButtons(): Array<IWindowButton> {
    const address = this.account.RegistrationIpAddress;
    const buttons: Array<IWindowButton> = [
      {
        text: "New secret key",
        warning: `The old key of ${this.account.Name} stops working, and you have to pass on the new one.`,
        serviceFunction: () => AccountService.GenerateNewSecretKey(this.account.AccountId),
      },
    ];

    if (this.account.RegistrationStatus !== RegistrationStatusEnum.Rejected) {
      buttons.push({ text: "Reject", serviceFunction: () => this.reject() });
      if (address) {
        buttons.push({
          text: "Reject and block",
          warning: `After this, ${this.account.Name} can't log in, and nobody at ${address} can reach the server.`,
          serviceFunction: () => this.rejectAndBlock(address),
        });
      }
    }

    return buttons;
  }

  private reject(): Promise<ResponseObject> {
    return AccountService.UpdateAccount(this.account.AccountId, RegistrationStatusEnum.Rejected, this.account.Roles);
  }

  // Blocked first, so an address that can't be blocked leaves the account as it was
  private async rejectAndBlock(address: string): Promise<ResponseObject> {
    const response = await SecurityService.AddToServerBlocklist(address, this.account.AccountId);
    return response.error ? response : this.reject();
  }
}
