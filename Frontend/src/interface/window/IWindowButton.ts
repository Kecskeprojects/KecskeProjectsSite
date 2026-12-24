export default interface IWindowButton {
  text: string;
  serviceFunction: () => Promise<unknown>;
}
