// The backend's AccountResource
export default interface IUserAccountJson {
  accountId: number;
  userName: string;
  // One of RegistrationStatusEnum
  registrationStatus: number;
  // An account from before it was stored has none
  registrationIpAddress: string | null;
  // Both are ISO dates in UTC, ending in "Z"
  createdOnUtc: string;
  lastLoginOnUtc: string | null;
  roles: Array<string>;
}
