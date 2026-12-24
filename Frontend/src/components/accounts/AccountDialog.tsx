import type { JSX } from "react";
import useCloseToList from "../../hooks/useCloseToList";
import type IAccountDialogProps from "../../interface/accounts/IAccountDialogProps";
import ResponseObject from "../../models/ResponseObject";
import FormatTools from "../../tools/FormatTools";
import EditWindowBase from "../window/EditWindowBase";
import AccountWindowDescription from "../window/WindowDescriptions/AccountWindowDescription";

export default function AccountDialog(props: IAccountDialogProps): JSX.Element {
  const close = useCloseToList();
  const lastLogin = props.account.LastLoginOnUtc;

  function closeIfSaved(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      props.onSave();
      close();
    }
  }

  return (
    <EditWindowBase
      isDialog
      windowDescription={new AccountWindowDescription(props.account, props.roles)}
      responseHandler={closeIfSaved}
      onClose={close}
    >
      <dl className="account-details">
        <dt>Status</dt>
        <dd>{props.account.StatusText}</dd>
        <dt>Registered</dt>
        <dd>{FormatTools.dateTime(props.account.CreatedOnUtc)}</dd>
        <dt>From</dt>
        <dd>{props.account.RegistrationIpAddress ?? "Not known"}</dd>
        <dt>Last login</dt>
        <dd>{lastLogin ? FormatTools.dateTime(lastLogin) : "Never"}</dd>
      </dl>
      <h2>Roles</h2>
    </EditWindowBase>
  );
}
