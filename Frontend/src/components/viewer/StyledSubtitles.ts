import JASSUB from "jassub";
import type { Demuxer } from "movi-player/demuxer";
import type { MoviElement, Packet, SubtitleRenderer, SubtitleTrack } from "movi-player/element/slim";
import Constants from "../../enum/Constants";

// Draws one styled (ASS) subtitle track over the picture, with its fonts, colors and places. Movi would show only its text.
// Movi calls it: with the track's styles, then with each line as it reads the file, and for every frame
export default class StyledSubtitles implements SubtitleRenderer {
  private readonly player: MoviElement;
  private readonly canvas = document.createElement("canvas");
  private ownSubtitles?: HTMLElement;
  private jassub?: JASSUB;
  private isReady = false;
  private delay = 0;

  constructor(player: MoviElement) {
    this.player = player;

    // The page's CSS doesn't reach into the player
    this.canvas.style.cssText =
      "position: absolute; inset: 0; z-index: 5; width: 100%; height: 100%; object-fit: contain; pointer-events: none";
  }

  mount(ownSubtitles: HTMLElement): void {
    this.ownSubtitles = ownSubtitles;
  }

  // Movi calls it twice when the track is switched on
  async configure(_track: SubtitleTrack, styles?: Uint8Array): Promise<void> {
    if (this.jassub) {
      return;
    }

    this.jassub = new JASSUB({
      canvas: this.canvas,
      subContent: StyledSubtitles.getText(styles),
      fonts: this.getFonts(),
      queryFonts: false,
    });
    await this.jassub.ready;
    this.isReady = true;
  }

  async pushPacket({ data, timestamp, duration }: Packet): Promise<void> {
    const line = StyledSubtitles.getText(data);
    await this.jassub?.ready;
    await this.jassub?.renderer.processChunk(line, Math.round(timestamp * 1000), Math.round(duration * 1000));
  }

  async render(mediaTime: number, width: number, height: number): Promise<void> {
    // Beside Movi's own subtitles, which it hides while they are empty, and moves to another window and back
    if (this.ownSubtitles?.previousElementSibling !== this.canvas) {
      this.ownSubtitles?.before(this.canvas);
    }

    if (this.isReady) {
      const expectedDisplayTime = performance.now();
      await this.jassub?.manualRender({ mediaTime: mediaTime - this.delay, width, height, expectedDisplayTime });
    }
  }

  setDelay(seconds: number): void {
    this.delay = seconds;
  }

  clear(): void {
    // Movi calls it for each jump, but the lines can stay: they are numbered, and one that comes again isn't added twice
  }

  async destroy(): Promise<void> {
    this.isReady = false;
    await this.jassub?.destroy();
  }

  // What is attached to the film, mostly fonts. Movi has read it all with the film's start, but doesn't pass it on yet
  private getFonts(): Array<Uint8Array> {
    // eslint-disable-next-line @typescript-eslint/dot-notation -- private in Movi, and TypeScript allows it only like this
    const demuxer = this.player.player?.["demuxer"] as Demuxer | null | undefined;
    const streams = demuxer?.getBindings();
    const fonts: Array<Uint8Array> = [];

    for (let i = 0; streams && i < streams.getStreamCount(); i++) {
      const isAttachment = streams.getStreamInfo(i)?.type === Constants.PlayerAttachmentType;
      const font = isAttachment && streams.getExtradata(i);
      if (font) {
        fonts.push(font);
      }
    }

    return fonts;
  }

  private static getText(data?: Uint8Array): string {
    return new TextDecoder().decode(data);
  }
}
