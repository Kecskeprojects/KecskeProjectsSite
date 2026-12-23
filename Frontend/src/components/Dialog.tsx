import { useLayoutEffect, useRef, type JSX, type MouseEvent } from "react";
import type IDialogProps from "../interface/IDialogProps";
import StyleTools from "../tools/StyleTools";

// Something over the page, which can't be used meanwhile. It is open as long as it is on the page. Esc, a phone's Back
// button and a click beside it close it
export default function Dialog(props: IDialogProps): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const isPressedBeside = useRef<boolean>(false);

  // A layout effect ends before the element goes, so the browser can put the focus back to where it was
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  // What is beside a dialog belongs to it, outside its box
  function isBeside(e: MouseEvent<HTMLDialogElement>): boolean {
    const box = e.currentTarget.getBoundingClientRect();
    const isInBox = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    return e.target === e.currentTarget && !isInBox;
  }

  // Text selected in the dialog and let go beside it sends a click there too, so the press has to be there as well.
  // The close event comes late: when the dialog is open again (React's second mount in development) or gone, it is over
  return (
    <dialog
      ref={dialog}
      className={StyleTools.joinClasses("dialog", props.className)}
      aria-label={props.label}
      data-theme={props.theme}
      onMouseDown={(e) => {
        isPressedBeside.current = isBeside(e);
      }}
      onClick={(e) => {
        if (isPressedBeside.current && isBeside(e)) {
          props.onClose();
        }
      }}
      onClose={(e) => {
        if (e.currentTarget.isConnected && !e.currentTarget.open) {
          props.onClose();
        }
      }}
    >
      {props.children}
    </dialog>
  );
}
