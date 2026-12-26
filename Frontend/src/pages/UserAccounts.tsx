import { useState, type JSX } from "react";
import { useSearchParams } from "react-router-dom";
import AdminPage from "../components/AdminPage";
import SecretKeyDialog from "../components/SecretKeyDialog";
import EditWindowBase from "../components/window/EditWindowBase";
import AccountWindowDescription from "../components/window/WindowDescriptions/AccountWindowDescription";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import useCloseToList from "../hooks/useCloseToList";
import AccountService from "../services/AccountService";
import RoleService from "../services/RoleService";

export default function UserAccounts(): JSX.Element {
  const [query] = useSearchParams();
  const closeToList = useCloseToList();
  // The backend keeps only the key's hash, so it can't be shown again
  const [secretKey, setSecretKey] = useState<string>();
  const { data: accounts, countChange } = useAdminPageData(AccountService.GetUsers);
  const { data: roles } = useAdminPageData(RoleService.GetRoles);
  const openAccount = accounts?.find((account) => account.Key === query.get(Constants.AccountQueryName));

  // Only the answer to a new secret key has a content
  function successHandler(content: unknown): void {
    setSecretKey(content as string | undefined);
    countChange();
  }

  // Without the roles the dialog would save none
  return (
    <AdminPage
      title="User accounts"
      lead="Who may log in, and with which roles."
      items={accounts}
      emptyText="There are no accounts."
    >
      {openAccount && roles && !secretKey ? (
        <EditWindowBase
          isDialog
          windowDescription={new AccountWindowDescription(openAccount, roles)}
          onSuccess={successHandler}
          onClose={closeToList}
        />
      ) : null}
      {secretKey ? (
        <SecretKeyDialog
          secretKey={secretKey}
          lead="It's shown only now. Give it to the account's owner: the old one no longer works."
          onClose={() => setSecretKey(undefined)}
        />
      ) : null}
    </AdminPage>
  );
}
