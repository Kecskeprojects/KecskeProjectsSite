export default interface ISecretKeyDialogProps {
  secretKey: string;
  // What it is for, above the key
  lead: string;
  onClose: () => void;
}
