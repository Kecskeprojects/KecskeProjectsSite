import type UserAccountData from "../../models/UserAccountData";

export default interface IAccountDialogProps {
  account: UserAccountData;
  // All there are to give
  roles: Array<string>;
  onSave: (response: unknown) => void;
}
