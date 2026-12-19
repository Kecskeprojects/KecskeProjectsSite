import type { JSX } from "react";
import type ISecretKeyProps from "../interface/ISecretKeyProps";
import ClipboardTools from "../tools/ClipboardTools";
import IconButton from "./IconButton";

export default function SecretKey(props: ISecretKeyProps): JSX.Element {
  return (
    <div className="secret-key">
      <code>{props.secretKey}</code>
      <IconButton icon="copy" label="Copy" onClick={() => void ClipboardTools.copy(props.secretKey)} />
    </div>
  );
}
