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
  title: string;
  lead = "Switch on the roles it should have.";
  buttonText: string;
  serviceFunction: (form: FormData) => Promise<ResponseObject>;
  inputArray: Array<IInputForEdit>;
  extraButtons: Array<IWindowButton>;

  constructor(account: UserAccountData, roles: Array<string>) {
    const lastLogin = account.LastLoginOnUtc;
    // The backend would refuse the Admin role, which is given only in the database
    const roleChoices = roles.filter((role) => role !== RoleEnum.Admin);

    this.title = account.Name;
    this.buttonText = account.RegistrationStatus === RegistrationStatusEnum.Approved ? "Save the roles" : "Approve";

    this.serviceFunction = (form) =>
      AccountService.UpdateAccount(
        account.AccountId,
        RegistrationStatusEnum.Approved,
        RoleTools.getSwitchedOnRoles(roleChoices, form),
      );

    this.inputArray = [
      { label: "Status", name: "status", inputType: InputTypes.Information, startValue: account.StatusText },
      {
        label: "Registered",
        name: "registered",
        inputType: InputTypes.Information,
        startValue: FormatTools.formatDateTime(account.CreatedOnUtc),
      },
      {
        label: "From",
        name: "registrationIpAddress",
        inputType: InputTypes.Information,
        startValue: account.RegistrationIpAddress ?? "Not known",
      },
      {
        label: "Last login",
        name: "lastLogin",
        inputType: InputTypes.Information,
        startValue: lastLogin ? FormatTools.formatDateTime(lastLogin) : "Never",
      },
      ...RoleTools.getInputs(roleChoices, account.Roles),
    ];

    this.extraButtons = [
      { text: "New secret key", serviceFunction: () => AccountService.GenerateNewSecretKey(account.AccountId) },
    ];

    if (account.RegistrationStatus !== RegistrationStatusEnum.Rejected) {
      this.extraButtons.push({ text: "Reject", serviceFunction: () => this.reject(account) });

      const address = account.RegistrationIpAddress;
      if (address) {
        this.extraButtons.push({
          text: "Reject and block",
          serviceFunction: () => this.rejectAndBlock(account, address),
        });
      }
    }
  }

  private reject(account: UserAccountData): Promise<ResponseObject> {
    return AccountService.UpdateAccount(account.AccountId, RegistrationStatusEnum.Rejected, account.Roles);
  }

  // Blocked first, so an address that can't be blocked leaves the account as it was
  private async rejectAndBlock(account: UserAccountData, address: string): Promise<ResponseObject> {
    const response = await SecurityService.AddToServerBlocklist(address, account.AccountId);
    return response.error ? response : this.reject(account);
  }
}
