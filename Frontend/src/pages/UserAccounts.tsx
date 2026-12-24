import { useEffect, useState, type JSX } from "react";
import { useSearchParams } from "react-router-dom";
import AccountDialog from "../components/accounts/AccountDialog";
import List from "../components/list/List";
import Constants from "../enum/Constants";
import type UserAccountData from "../models/UserAccountData";
import AccountService from "../services/AccountService";
import RoleService from "../services/RoleService";
import LogTools from "../tools/LogTools";

export default function UserAccounts(): JSX.Element {
  const [query] = useSearchParams();
  const [accounts, setAccounts] = useState<Array<UserAccountData>>();
  const [roles, setRoles] = useState<Array<string>>();
  // Each change loads the accounts again
  const [changeCount, setChangeCount] = useState<number>(0);
  const openAccount = accounts?.find((account) => account.Key === query.get(Constants.AccountQueryName));

  useEffect(() => {
    AccountService.GetUserAccounts()
      .then((data) => setAccounts((current) => data ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [changeCount]);

  useEffect(() => {
    RoleService.GetRoles()
      .then(setRoles)
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, []);

  // Without the roles the dialog would save none
  return (
    <div className="admin-page">
      <header>
        <h1>User accounts</h1>
        <p>Who may log in, and with which roles.</p>
      </header>
      <List items={accounts} emptyText="There are no accounts." />
      {openAccount && roles ? (
        <AccountDialog account={openAccount} roles={roles} onSave={() => setChangeCount((count) => count + 1)} />
      ) : (
        <></>
      )}
    </div>
  );
}
