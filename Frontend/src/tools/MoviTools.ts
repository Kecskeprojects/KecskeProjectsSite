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

  // A second click on the seek bar would otherwise read the file while the first one still does, which Movi takes for
  // the end of the sound. Of the clicks made while a seek runs, only the last one counts
  static keepSeeksApart(element: MoviElement): void {
    element.addEventListener("statechange", () => {
      const player = element.player;
      if (!player || Object.hasOwn(player, "seek")) {
        return;
      }

      const seek = player.seek.bind(player);
      let runningSeek: Promise<void> | undefined;
      let seekCount = 0;
      player.seek = async (...request) => {
        const seekNumber = ++seekCount;
        while (runningSeek) {
          await runningSeek.catch(() => undefined);
          if (seekNumber !== seekCount) {
            return;
          }
        }

        runningSeek = seek(...request);
        try {
          await runningSeek;
        } finally {
          runningSeek = undefined;
        }
      };
    });
  }

  // Movi wakes the sound after a seek only if it already sleeps, and Firefox takes some milliseconds to put it to sleep
  static wakeSoundOnPlay(element: MoviElement): void {
    element.addEventListener("statechange", () => {
      const player = element.player;
      if (player?.getState() === "playing") {
        // eslint-disable-next-line @typescript-eslint/dot-notation -- private in Movi, and TypeScript allows it only like this
        const { audioContext } = player["audioRenderer"] as { audioContext: AudioContext | null };
        void audioContext?.resume();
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
