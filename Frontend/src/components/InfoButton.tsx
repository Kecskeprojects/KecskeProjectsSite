import { useId, useRef, type JSX } from "react";
import Icon from "./Icon";

// An icon that explains the word beside it: while the mouse is over it, or after a tap or the Enter key
export default function InfoButton(props: { label: string; text: string }): JSX.Element {
  const textId = useId();
  const text = useRef<HTMLDivElement>(null);

  return (
    <>
      <button
        type="button"
        className="info-button"
        aria-label={`About "${props.label}"`}
        popoverTarget={textId}
        popoverTargetAction="show"
        onMouseEnter={(e) => text.current?.showPopover({ source: e.currentTarget })}
        onMouseLeave={() => text.current?.hidePopover()}
      >
        <Icon name="info" />
      </button>
      <div ref={text} id={textId} className="info-text" popover="auto">
        {props.text}
      </div>
    </>
  );
}
