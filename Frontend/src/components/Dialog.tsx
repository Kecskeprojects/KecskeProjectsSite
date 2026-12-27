import { useLayoutEffect, useRef, type JSX, type MouseEvent, type ReactNode } from "react";
import StyleTools from "../tools/StyleTools";
import IconButton from "./IconButton";

export default function Dialog(props: {
  // Its title, and what a screen reader calls it
  label: string;
  // Without the box, the title and the close button
  isFrameless?: boolean;
  className?: string;
  // The user closed it. Whoever put it on the page takes it off
  onClose: () => void;
  children: ReactNode;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const isPressedBeside = useRef<boolean>(false);

  // A layout effect ends before the element goes, so the browser can put the focus back to where it was
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  // What lands on the dialog itself, and not on its content, is beside it
  function isBeside(e: MouseEvent<HTMLDialogElement>): boolean {
    return e.target === e.currentTarget;
  }

  return (
    <dialog
      ref={dialog}
      className={StyleTools.joinClasses("dialog", props.className)}
      aria-label={props.label}
      onMouseDown={(e) => {
        isPressedBeside.current = isBeside(e);
      }}
      onClick={(e) => {
        // Text selected in the dialog and let go beside it sends a click there too
        if (isPressedBeside.current && isBeside(e)) {
          props.onClose();
        }
      }}
      onClose={(e) => {
        // The event comes late: by then the dialog can be gone, or open again (React's second mount in development)
        if (e.currentTarget.isConnected && !e.currentTarget.open) {
          props.onClose();
        }
      }}
    >
      {props.isFrameless ? (
        props.children
      ) : (
        <div className="dialog-box">
          <header>
            <h2>{props.label}</h2>
            <IconButton icon="close" label="Close" onClick={props.onClose} />
          </header>
          {props.children}
        </div>
      )}
    </dialog>
  );
}
