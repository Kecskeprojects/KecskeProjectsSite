import type { JSX } from "react";
import LayoutEnum from "../../enum/list/LayoutEnum";
import type IListToolbarProps from "../../interface/list/IListToolbarProps";
import type ISortOption from "../../interface/list/ISortOption";
import IconButton from "../IconButton";

// The buttons above a List: the order of its items, its direction, and the layout
export default function ListToolbar({ settings }: IListToolbarProps): JSX.Element {
  function renderSortButton(option: ISortOption): JSX.Element {
    return (
      <button
        key={option.name}
        type="button"
        className="pill"
        aria-pressed={option === settings.sortOption}
        onClick={() => settings.changeSort(option)}
      >
        {option.label}
      </button>
    );
  }

  return (
    <div className="toolbar">
      {settings.sortOptions.length > 0 ? (
        <div className="sorting">
          <div className="pills small" role="group" aria-label="Order">
            {settings.sortOptions.map((option) => renderSortButton(option))}
          </div>
          <IconButton
            icon={settings.isDescending ? "descending" : "ascending"}
            label="Descending"
            isPressed={settings.isDescending}
            onClick={settings.reverse}
          />
        </div>
      ) : (
        <></>
      )}
      <div className="layout-switch" role="group" aria-label="Layout">
        <IconButton
          icon="list"
          label="List"
          isPressed={!settings.isGrid}
          onClick={() => settings.changeLayout(LayoutEnum.List)}
        />
        <IconButton
          icon="grid"
          label="Grid"
          isPressed={settings.isGrid}
          onClick={() => settings.changeLayout(LayoutEnum.Grid)}
        />
      </div>
    </div>
  );
}
