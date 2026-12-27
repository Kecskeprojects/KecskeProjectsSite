import { MoviPlayer, type MoviElement } from "movi-player/react/slim";
import wasmAddress from "movi-player/movi.wasm?url";
import { useLayoutEffect, useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FileTypeEnum from "../../enum/files/FileTypeEnum";
import type IMediaPlayerProps from "../../interface/viewer/IMediaPlayerProps";
import FileRouteTools from "../../tools/files/FileRouteTools";
import MoviTools from "../../tools/MoviTools";
import StyleTools from "../../tools/StyleTools";
import Thumb from "../Thumb";
import StyledSubtitles from "./StyledSubtitles";

export default function MediaPlayer(props: IMediaPlayerProps): JSX.Element {
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<MoviElement>(null);
  // A sound without a cover: the player is only a bar then
  const [isBar, setIsBar] = useState<boolean>(false);
  const { FileDirectoryPath: path, Name: name } = props.file;
  const isSound = props.file.Type === FileTypeEnum.Audio;
  const isReadWhole = props.file.SizeInBytes <= Constants.PlayerWholeFileInMB * 1024 * 1024;
  const bufferInMB = isReadWhole ? Constants.PlayerWholeFileInMB : Constants.PlayerBufferInMB;

  useLayoutEffect(() => {
    const element = player.current;
    if (!element || !frame.current) {
      return;
    }

    MoviTools.setBufferSize(element, bufferInMB);
    MoviTools.keepSeeksApart(element);
    MoviTools.wakeSoundOnPlay(element);
    element.addEventListener("audiostripchange", (e) => setIsBar((e as CustomEvent<{ strip: boolean }>).detail.strip));

    // Each styled subtitle track gets its own renderer, and every other track is Movi's to show
    element.addEventListener("subtitletrackchange", () => {
      const isStyled = element.player?.trackManager.getActiveSubtitleTrack()?.codec === "ass";
      element.setSubtitleRenderer(isStyled ? new StyledSubtitles(element) : null);
    });

    // Without this Movi asks Google for a font
    const font = document.createElement("style");
    font.dataset.moviFont = "";
    element.shadowRoot?.append(font);

    // Its keys work only while it has the focus, which nothing has after another file's player is gone
    if (document.activeElement === document.body) {
      element.focus();
    }

    return MoviTools.keepMenuIn(frame.current);
  }, [bufferInMB]);

  return (
    <>
      {isBar ? <Thumb item={props.file} /> : null}
      <div ref={frame} className={StyleTools.joinClasses("media-player", isBar && "bar")}>
        <MoviPlayer
          ref={player}
          wasmurl={wasmAddress}
          controls
          playsinline
          themecolor="var(--accent) var(--accent-2)"
          title={name}
          showtitle
          // A video's name is beside it already, but a sound's bar needs the row, for a button on a phone
          titlemode={isSound ? undefined : "fullscreen"}
          // A sound's cover. For a video it would be previews on the seek bar, which read more of the file
          thumb={isSound}
          poster={props.file.PictureAddress}
          // Last, because the player starts with it
          src={FileRouteTools.getBackendFileAddress(path, name)}
        />
      </div>
    </>
  );
}
