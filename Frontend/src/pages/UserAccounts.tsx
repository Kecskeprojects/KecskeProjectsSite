import { useEffect, useState, type JSX } from "react";
import { useSearchParams } from "react-router-dom";
import AccountDialog from "../components/accounts/AccountDialog";
import AdminPage from "../components/AdminPage";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import AccountService from "../services/AccountService";
import RoleService from "../services/RoleService";
import LogTools from "../tools/LogTools";

export default function UserAccounts(): JSX.Element {
  const [query] = useSearchParams();
  const { data: accounts, countChange } = useAdminPageData(AccountService.GetUserAccounts);
  const [roles, setRoles] = useState<Array<string>>();
  const openAccount = accounts?.find((account) => account.Key === query.get(Constants.AccountQueryName));

  useEffect(() => {
    RoleService.GetRoles()
      .then(setRoles)
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, []);

  // Without the roles the dialog would save none
  return (
    <AdminPage
      title="User accounts"
      lead="Who may log in, and with which roles."
      items={accounts}
      emptyText="There are no accounts."
    >
      {openAccount && roles ? <AccountDialog account={openAccount} roles={roles} onSave={countChange} /> : <></>}
    </AdminPage>
  );
}
