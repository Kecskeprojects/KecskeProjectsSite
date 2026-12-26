import type { JSX } from "react";
import type ISecretKeyDialogProps from "../interface/ISecretKeyDialogProps";
import ClipboardTools from "../tools/ClipboardTools";
import Dialog from "./Dialog";
import IconButton from "./IconButton";

export default function SecretKeyDialog(props: ISecretKeyDialogProps): JSX.Element {
  return (
    <Dialog label="New secret key" onClose={props.onClose}>
      <p>{props.lead}</p>
      <div className="secret-key">
        <code>{props.secretKey}</code>
        <IconButton icon="copy" label="Copy" onClick={() => void ClipboardTools.copy(props.secretKey)} />
      </div>
    </Dialog>
  );
}
