// The backend's AccountResource
export default interface IUserAccountJson {
  accountId: number;
  userName: string;
  // One of RegistrationStatusEnum
  registrationStatus: number;
  // An ISO date in UTC, ending in "Z"
  createdOnUtc: string;
  roles: Array<string>;
}
