import { useId, useRef, useSyncExternalStore, type JSX } from "react";
import Themes from "../../enum/Themes";
import type ITheme from "../../interface/ITheme";
import ThemeStore from "../../utilities/ThemeStore";
import Icon from "../Icon";

// Between the button and the list above it, in pixels
const gap = 8;

// The theme in use as a button, which opens the list. The list is a popover: Esc or a click elsewhere closes it
export default function ThemeMenu(): JSX.Element {
  const current = useSyncExternalStore(ThemeStore.subscribe, ThemeStore.getSnapshot);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();

  // A popover lies outside the page's layout, so it is placed above its button as it opens. The place is given from the
  // window's lower left corner, like the button's own, so resizing the window doesn't part them
  function placeList(e: React.ToggleEvent<HTMLDivElement>): void {
    const box = button.current?.getBoundingClientRect();
    if (e.newState === "open" && box) {
      e.currentTarget.style.left = `${box.left}px`;
      e.currentTarget.style.bottom = `${document.documentElement.clientHeight - box.top + gap}px`;
    }
  }

  // The attributes give it the colors of its own theme, not the page's
  function renderDot({ key, isLight }: ITheme): JSX.Element {
    return <span className="theme-dot" data-theme={key} data-scheme={isLight ? "light" : "dark"}></span>;
  }

  function renderOption(theme: ITheme): JSX.Element {
    return (
      <button
        key={theme.key}
        type="button"
        className="theme-option"
        aria-pressed={theme === current}
        popoverTarget={listId}
        popoverTargetAction="hide"
        onClick={() => ThemeStore.set(theme.key)}
      >
        {renderDot(theme)}
        <span>
          <strong>{theme.label}</strong>
          <small>{theme.description}</small>
        </span>
      </button>
    );
  }

  function renderGroup(heading: string, isLight: boolean): JSX.Element {
    return (
      <div role="group" aria-label={heading}>
        <div className="sidebar-label">{heading}</div>
        {Themes.All.filter((theme) => theme.isLight === isLight).map((theme) => renderOption(theme))}
      </div>
    );
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="theme-button"
        title={`Theme: ${current.label}`}
        popoverTarget={listId}
      >
        {renderDot(current)}
        <span className="label">{current.label}</span>
        <Icon name="more" />
      </button>
      <div id={listId} className="theme-menu" popover="auto" onBeforeToggle={placeList}>
        {renderGroup("Dark", false)}
        {renderGroup("Light", true)}
      </div>
    </>
  );
}
