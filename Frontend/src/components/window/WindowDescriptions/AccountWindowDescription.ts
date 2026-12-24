import InputTypesEnum from "../../../enum/InputTypesEnum";
import RegistrationStatusEnum from "../../../enum/RegistrationStatusEnum";
import type IInputForEdit from "../../../interface/input/IInputForEdit";
import type IWindowButton from "../../../interface/window/IWindowButton";
import type IWindowDescription from "../../../interface/window/IWindowDescription";
import type ResponseObject from "../../../models/ResponseObject";
import type UserAccountData from "../../../models/UserAccountData";
import AccountService from "../../../services/AccountService";

// Approves the account with the switched on roles, or rejects it
export default class AccountWindowDescription implements IWindowDescription {
  title: string;
  className = "account-window";
  buttonText: string;
  serviceFunction: (form: FormData) => Promise<ResponseObject>;
  inputArray: Array<IInputForEdit>;
  extraButtons: Array<IWindowButton>;

  constructor(account: UserAccountData, roles: Array<string>) {
    this.title = account.Name;
    this.buttonText = account.RegistrationStatus === RegistrationStatusEnum.Approved ? "Save the roles" : "Approve";

    this.serviceFunction = (form) =>
      AccountService.UpdateUserAccount(
        account.AccountId,
        RegistrationStatusEnum.Approved,
        roles.filter((role) => form.has(role)),
      );

    this.inputArray = roles.map((role) => ({
      label: role,
      name: role,
      inputType: InputTypesEnum.Checkbox,
      startValue: account.Roles.includes(role) ? "true" : undefined,
    }));

    this.extraButtons = [
      { text: "New secret key", serviceFunction: () => AccountService.GenerateNewSecretKey(account.AccountId) },
    ];

    if (account.RegistrationStatus !== RegistrationStatusEnum.Rejected) {
      this.extraButtons.push({
        text: "Reject",
        serviceFunction: () =>
          AccountService.UpdateUserAccount(account.AccountId, RegistrationStatusEnum.Rejected, account.Roles),
      });
    }
  }
}
