import type { JSX } from "react";
import Button from "./Button";
import Dialog from "./Dialog";

export default function QuestionDialog(props: {
  // The text of the button that was pressed, such as "Stop sharing"
  action: string;
  // What happens if it goes on
  warning: string;
  onConfirm: () => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <Dialog label={`${props.action}?`} onClose={props.onClose}>
      <p>{props.warning}</p>
      <footer>
        <Button onClick={props.onClose}>Cancel</Button>
        <Button variant="glow" onClick={props.onConfirm}>
          {props.action}
        </Button>
      </footer>
    </Dialog>
  );
}
