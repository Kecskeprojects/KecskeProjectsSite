import type { MoviElement, PlayerConfig } from "movi-player/element/slim";

export default class MoviTools {
  // Set as the player starts to load. Its own buffersize comes later, and turns what it has read by then into zeros
  static setBufferSize(element: MoviElement, bufferInMB: number): void {
    element.addEventListener("statechange", () => {
      // eslint-disable-next-line @typescript-eslint/dot-notation -- private in Movi, and TypeScript allows it only like this
      const settings = element.player?.["config"] as PlayerConfig | undefined;
      if (settings) {
        settings.cache = { type: "lru", maxSizeMB: bufferInMB };
      }
    });
  }

  // The player puts its right-click menu at the end of the page, where the viewer would cover it
  static keepMenuIn(frame: HTMLElement): () => void {
    const menuMover = new MutationObserver(() => {
      const menu = document.body.querySelector(":scope > [data-movi-menu-portal]");
      if (menu) {
        frame.append(menu);
      }
    });
    menuMover.observe(document.body, { childList: true });
    return () => menuMover.disconnect();
  }
}
