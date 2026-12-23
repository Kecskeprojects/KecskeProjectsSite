import type { ReactNode } from "react";

export default interface IDialogProps {
  // What a screen reader calls it
  label: string;
  className?: string;
  // The key of the theme to show it in, if not the page's
  theme?: string;
  // The user closed it. Whoever put it on the page takes it off
  onClose: () => void;
  children: ReactNode;
}
