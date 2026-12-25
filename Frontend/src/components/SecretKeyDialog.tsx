import type { JSX } from "react";
import type ISecretKeyDialogProps from "../interface/ISecretKeyDialogProps";
import Button from "./Button";
import Dialog from "./Dialog";
import SecretKey from "./SecretKey";

export default function SecretKeyDialog(props: ISecretKeyDialogProps): JSX.Element {
  return (
    <Dialog label="New secret key" onClose={props.onClose}>
      <div className="dialog-box">
        <h2>New secret key</h2>
        <p>{props.children}</p>
        <SecretKey secretKey={props.secretKey} />
        <footer>
          <Button onClick={props.onClose}>Close</Button>
        </footer>
      </div>
    </Dialog>
  );
}
