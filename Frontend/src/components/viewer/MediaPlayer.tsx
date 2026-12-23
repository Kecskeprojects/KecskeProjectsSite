import type { PlayerConfig } from "movi-player/element/slim";
import { MoviPlayer, type MoviElement } from "movi-player/react/slim";
import wasmAddress from "movi-player/movi.wasm?url";
import { useLayoutEffect, useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FileTypeEnum from "../../enum/files/FileTypeEnum";
import type IMediaPlayerProps from "../../interface/viewer/IMediaPlayerProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import StyleTools from "../../tools/StyleTools";
import Thumb from "../list/Thumb";
import StyledSubtitles from "./StyledSubtitles";

// A video or a sound in Movi Player, which plays more formats than the browser and switches between a file's tracks. Only
// this file and StyledSubtitles know the player, so another one would replace just these. It is made anew for each file
export default function MediaPlayer({ file }: IMediaPlayerProps): JSX.Element {
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<MoviElement>(null);
  // A sound without a cover: the player is only a bar then
  const [isBar, setIsBar] = useState<boolean>(false);
  const { FileDirectoryPath: path, Name: name } = file;
  const isSound = file.Type === FileTypeEnum.Audio;
  const isReadWhole = file.SizeInBytes <= Constants.PlayerWholeFileInMB * 1024 * 1024;
  const bufferInMB = isReadWhole ? Constants.PlayerWholeFileInMB : Constants.PlayerBufferInMB;

  useLayoutEffect(() => {
    const element = player.current;
    if (!element || !frame.current) {
      return;
    }

    setBufferSize(element, bufferInMB);
    element.addEventListener("audiostripchange", (e) => setIsBar((e as CustomEvent<{ strip: boolean }>).detail.strip));

    // Each styled subtitle track gets its own renderer, and every other track is Movi's to show
    element.addEventListener("subtitletrackchange", () => {
      const isStyled = element.player?.trackManager.getActiveSubtitleTrack()?.codec === "ass";
      element.setSubtitleRenderer(isStyled ? new StyledSubtitles(element) : null);
    });

    // Movi asks Google for a font unless this is there. It can come too late, and then only the site's CSP stops that
    const font = document.createElement("style");
    font.dataset.moviFont = "";
    element.shadowRoot?.append(font);

    // Its keys work only while it has the focus, which nothing has after another file's player is gone
    if (document.activeElement === document.body) {
      element.focus();
    }

    return keepMenuIn(frame.current);
  }, [bufferInMB]);

  // The title: a video's is beside it already, but a sound's bar needs the row, for a button on a phone. The thumb: a
  // sound's cover. For a video it would be previews on the seek bar, which read more of the file. The src comes last,
  // because the player starts with it
  return (
    <>
      {isBar ? <Thumb name={name} view={file.getRow()} /> : <></>}
      <div ref={frame} className={StyleTools.joinClasses("player", isBar && "bar")}>
        <MoviPlayer
          ref={player}
          wasmurl={wasmAddress}
          controls
          playsinline
          themecolor="var(--accent) var(--accent-2)"
          title={name}
          showtitle
          titlemode={isSound ? undefined : "fullscreen"}
          thumb={isSound}
          poster={file.HasThumbnail ? FileRouteTools.getBackendThumbnailAddress(path, name) : undefined}
          src={FileRouteTools.getBackendFileAddress(path, name)}
        />
      </div>
    </>
  );
}

// Set as the player starts to load. Its own buffersize comes later, and turns what it has read by then into zeros
function setBufferSize(element: MoviElement, bufferInMB: number): void {
  element.addEventListener("statechange", () => {
    // eslint-disable-next-line @typescript-eslint/dot-notation -- private in Movi, and TypeScript allows it only like this
    const settings = element.player?.["config"] as PlayerConfig | undefined;
    if (settings) {
      settings.cache = { type: "lru", maxSizeMB: bufferInMB };
    }
  });
}

// The player puts its right-click menu at the end of the page, where the viewer would cover it. Gives what ends this
function keepMenuIn(frame: HTMLElement): () => void {
  const menuMover = new MutationObserver(() => {
    const menu = document.body.querySelector(":scope > [data-movi-menu-portal]");
    if (menu) {
      frame.append(menu);
    }
  });
  menuMover.observe(document.body, { childList: true });
  return () => menuMover.disconnect();
}
