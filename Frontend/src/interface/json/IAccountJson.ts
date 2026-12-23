// The backend's LoggedInAccount
export default interface IAccountJson {
  accountId: number;
  userName: string;
  roles: Array<string>;
}
