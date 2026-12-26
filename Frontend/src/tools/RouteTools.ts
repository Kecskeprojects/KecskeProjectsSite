import Constants from "../enum/Constants";
import BackendServiceTools from "./services/BackendServiceTools";

// The addresses that open a dialog over an admin's list
export default class RouteTools {
  static getAccountAddress(accountId: number): string {
    return `${Constants.UserAccountsRoute}${BackendServiceTools.BuildQuery({ [Constants.AccountQueryName]: accountId })}`;
  }

  static getFileDirectoryRowAddress(path: string): string {
    const query = BackendServiceTools.BuildQuery({ [Constants.FileDirectoryQueryName]: path });
    return `${Constants.FileDirectoryRowsRoute}${query}`;
  }
}
