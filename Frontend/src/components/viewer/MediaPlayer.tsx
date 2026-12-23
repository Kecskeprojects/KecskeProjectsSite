import wasmAddress from "movi-player/movi.wasm?url";
import { useEffect, useEffectEvent, useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FileTypeEnum from "../../enum/files/FileTypeEnum";
import type IMediaPlayerProps from "../../interface/viewer/IMediaPlayerProps";
import type FileData from "../../models/FileData";
import FileRouteTools from "../../tools/files/FileRouteTools";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import Thumb from "../list/Thumb";

// A video or a sound in Movi Player, which plays more formats than the browser and switches between a file's tracks. Only
// this file knows the player, so another one would replace it alone. It is made anew for each file
export default function MediaPlayer({ file, onError }: IMediaPlayerProps): JSX.Element {
  const frame = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  // A sound without a cover: the player is only a bar then
  const [isBar, setIsBar] = useState<boolean>(false);

  // Outside the effect's dependencies: a list loaded again has the same file as a new object, which mustn't start it over
  const create = useEffectEvent((element: HTMLElement) => createPlayer(file, getComputedStyle(element)));
  const fail = useEffectEvent(onError);

  // The player is large, so it comes with the first file that needs it
  useEffect(() => {
    const element = frame.current;
    let player: HTMLElement | undefined;
    let isGone = false;

    // The player puts its right-click menu at the end of the page, where the viewer would cover it
    const menuMover = new MutationObserver(() => {
      const menu = document.body.querySelector(":scope > [data-movi-menu-portal]");
      if (menu) {
        element?.append(menu);
      }
    });
    menuMover.observe(document.body, { childList: true });

    import("movi-player/element/slim")
      .then(() => {
        if (isGone || !element) {
          return;
        }

        player = create(element);
        player.addEventListener("audiostripchange", (e) => setIsBar((e as CustomEvent<{ strip: boolean }>).detail.strip));

        // Its keys work only while it has the focus, so it takes it from its frame, or from a file that is gone
        const isFocusFree = document.activeElement === element || document.activeElement === document.body;
        element.append(player);
        if (isFocusFree) {
          player.focus();
        }

        setIsLoaded(true);
      })
      .catch(() => fail());

    return () => {
      isGone = true;
      menuMover.disconnect();
      player?.remove();
    };
  }, []);

  // The viewer gives its focus to the first thing that takes it, which is the frame until the player is there
  return (
    <>
      {isBar ? <Thumb name={file.Name} view={file.getRow()} /> : <></>}
      <div ref={frame} className={StyleTools.joinClasses("player", isBar && "bar")} tabIndex={isLoaded ? undefined : 0}>
        {isLoaded ? (
          <></>
        ) : (
          <p className="loading-text" role="status">
            <Icon name="loading" />
            Loading…
          </p>
        )}
      </div>
    </>
  );
}

function createPlayer(file: FileData, style: CSSStyleDeclaration): HTMLElement {
  const player = document.createElement("movi-player");

  // Movi asks Google for a font unless this is there
  const font = document.createElement("style");
  font.dataset.moviFont = "";
  player.shadowRoot?.append(font);

  player.setAttribute("wasmurl", wasmAddress);
  player.setAttribute("controls", "");
  player.setAttribute("playsinline", "");
  player.setAttribute("buffersize", String(Constants.PlayerBufferInMB));
  player.setAttribute("themecolor", `${style.getPropertyValue("--accent")} ${style.getPropertyValue("--accent-2")}`);

  player.setAttribute("title", file.Name);
  player.setAttribute("showtitle", "");
  if (file.Type === FileTypeEnum.Audio) {
    // Its cover. For a video this would be previews on the seek bar, which read more of the file
    player.setAttribute("thumb", "");
  } else {
    // The name is beside it already. A sound's bar needs the title's row, for a button on a phone
    player.setAttribute("titlemode", "fullscreen");
  }

  const { FileDirectoryPath: path, Name: name } = file;
  if (file.HasThumbnail) {
    player.setAttribute("poster", FileRouteTools.getBackendThumbnailAddress(path, name));
  }

  player.setAttribute("src", FileRouteTools.getBackendFileAddress(path, name));
  return player;
}
