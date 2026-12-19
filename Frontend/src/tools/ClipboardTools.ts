import LogTools from "./LogTools";

export default class ClipboardTools {
  // The clipboard needs https or localhost, and the browser may refuse it
  static async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      LogTools.setInfoNotification("Copied");
    } catch {
      LogTools.setErrorNotification("Couldn't copy: select it and copy it by hand");
    }
  }
}
