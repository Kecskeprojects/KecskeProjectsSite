import { useEffect, useState, type JSX } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import Constants from "../../enum/Constants";
import RegistrationStatusEnum from "../../enum/RegistrationStatusEnum";
import AccountService from "../../services/AccountService";
import LogTools from "../../tools/LogTools";
import Icon from "../Icon";
import SidebarItem from "./SidebarItem";

export default function UserAccountsItem(): JSX.Element {
  const { pathname } = useLocation();
  const [query] = useSearchParams();
  const openAccount = query.get(Constants.AccountQueryName);
  const [waitingCount, setWaitingCount] = useState<number>(0);

  // Again on each page, and when an account's dialog closes, which may have approved it
  useEffect(() => {
    AccountService.GetUserAccounts()
      .then((accounts) => {
        const waiting = accounts?.filter((account) => account.RegistrationStatus === RegistrationStatusEnum.Waiting);
        setWaitingCount((current) => waiting?.length ?? current);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [pathname, openAccount]);

  return (
    <SidebarItem
      address={Constants.UserAccountsRoute}
      label="User accounts"
      picture={<Icon name="userAccounts" />}
      count={waitingCount > 0 ? waitingCount : undefined}
      isCurrent={pathname === Constants.UserAccountsRoute}
    />
  );
}
