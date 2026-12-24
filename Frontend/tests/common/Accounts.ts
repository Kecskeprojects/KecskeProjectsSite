import type IUserAccountJson from "../../src/interface/json/IUserAccountJson";
import type { Answer } from "../mocks/AxiosMock";
import { backendUrl } from "./FakeBackend";
import type { InternalAxiosRequestConfig } from "axios";

export function userAccount(
  accountId: number,
  userName: string,
  registrationStatus: number,
  roles: Array<string> = [],
  others: Partial<IUserAccountJson> = {},
): IUserAccountJson {
  return {
    accountId,
    userName,
    registrationStatus,
    registrationIpAddress: null,
    createdOnUtc: "2026-01-02T12:00:00Z",
    lastLoginOnUtc: null,
    roles,
    ...others,
  };
}

// Answers the requests of the User accounts page; any other one gets the success message of a change
export function answerAccounts(accounts: Array<IUserAccountJson>, roles: Array<string> = []): (config: InternalAxiosRequestConfig) => Answer {
  return (config) => {
    switch (config.url) {
      case `${backendUrl}/Account/GetUsers`:
        return { status: 200, data: { content: accounts } };
      case `${backendUrl}/Role/GetRoles`:
        return { status: 200, data: { content: roles } };
      default:
        return { status: 200, data: { message: "The account has been saved." } };
    }
  };
}
