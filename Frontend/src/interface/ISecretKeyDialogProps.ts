import type { ReactNode } from "react";

export default interface ISecretKeyDialogProps {
  secretKey: string;
  onClose: () => void;
  // The text above the key
  children: ReactNode;
}
