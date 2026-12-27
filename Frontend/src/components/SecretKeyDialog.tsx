import type { JSX } from "react";
import ClipboardTools from "../tools/ClipboardTools";
import Dialog from "./Dialog";
import IconButton from "./IconButton";

export default function SecretKeyDialog(props: {
  secretKey: string;
  // What it is for, above the key
  lead: string;
  onClose: () => void;
}): JSX.Element {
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
