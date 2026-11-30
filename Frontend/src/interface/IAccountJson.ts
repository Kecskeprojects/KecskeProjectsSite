// The logged-in account as the backend sends it (LoggedInAccount, camelCase); UserData is built from it
export default interface IAccountJson {
  accountId: number;
  userName: string;
  roles: Array<string>;
}
