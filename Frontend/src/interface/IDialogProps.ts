import type { ReactNode } from "react";

export default interface IDialogProps {
  // Its title, and what a screen reader calls it
  label: string;
  // Without the box, the title and the close button
  isFrameless?: boolean;
  className?: string;
  // The user closed it. Whoever put it on the page takes it off
  onClose: () => void;
  children: ReactNode;
}
