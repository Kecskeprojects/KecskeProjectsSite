import { useEffect, useState, type JSX } from "react";
import List from "../components/list/List";
import type UserAccountData from "../models/UserAccountData";
import AccountService from "../services/AccountService";
import LogTools from "../tools/LogTools";

export default function UserAccounts(): JSX.Element {
  const [accounts, setAccounts] = useState<Array<UserAccountData>>();

  useEffect(() => {
    AccountService.GetUserAccounts()
      .then(setAccounts)
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, []);

  return (
    <div className="admin-page">
      <header>
        <h1>User accounts</h1>
        <p>Who may log in, and with which roles.</p>
      </header>
      <List items={accounts} emptyText="There are no accounts." />
    </div>
  );
}
