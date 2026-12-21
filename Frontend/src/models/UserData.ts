import type IAccountJson from "../interface/json/IAccountJson";

export default class UserData {
  AccountId?: number;
  UserName?: string;
  Roles?: Array<string>;

  // No JSON (nobody logged in, or a refused login) gives an empty user
  constructor(userDataJson?: Partial<IAccountJson>) {
    if (userDataJson) {
      this.AccountId = userDataJson.accountId;
      this.UserName = userDataJson.userName;
      this.Roles = userDataJson.roles;
    }
  }

  hasRole(roleName: string): boolean {
    return this.Roles ? this.Roles.includes(roleName) : false;
  }

  hasRoles(roleNames?: Array<string>): boolean {
    if (!roleNames) {
      return true;
    }
    return this.Roles ? this.Roles.some((x) => roleNames.includes(x)) : false;
  }
}
