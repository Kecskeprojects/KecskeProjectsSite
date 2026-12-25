import { useState, type JSX } from "react";
import useCloseToList from "../../hooks/useCloseToList";
import type IAccountDialogProps from "../../interface/accounts/IAccountDialogProps";
import ResponseObject from "../../models/ResponseObject";
import FormatTools from "../../tools/FormatTools";
import Button from "../Button";
import Dialog from "../Dialog";
import SecretKey from "../SecretKey";
import EditWindowBase from "../window/EditWindowBase";
import AccountWindowDescription from "../window/WindowDescriptions/AccountWindowDescription";

export default function AccountDialog(props: IAccountDialogProps): JSX.Element {
  const close = useCloseToList();
  // The backend keeps only the key's hash, so it can't be shown again
  const [secretKey, setSecretKey] = useState<string>();
  const lastLogin = props.account.LastLoginOnUtc;

  function handleResponse(response: unknown): void {
    if (!(response instanceof ResponseObject)) {
      return;
    }

    if (typeof response.content === "string") {
      setSecretKey(response.content);
    } else if (response.message) {
      props.onSave(response);
      close();
    }
  }

  if (secretKey) {
    return (
      <Dialog label="New secret key" onClose={close}>
        <div className="dialog-box">
          <h2>New secret key</h2>
          <p>
            It&apos;s shown only now. Give it to <strong>{props.account.Name}</strong>: the old one no longer works.
          </p>
          <SecretKey secretKey={secretKey} />
          <footer>
            <Button onClick={close}>Close</Button>
          </footer>
        </div>
      </Dialog>
    );
  }

  return (
    <EditWindowBase
      isDialog
      windowDescription={new AccountWindowDescription(props.account, props.roles)}
      responseHandler={handleResponse}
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
