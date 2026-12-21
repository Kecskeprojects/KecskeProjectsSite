import type { JSX } from "react";
import LayoutEnum from "../../enum/LayoutEnum";
import type IListToolbarProps from "../../interface/IListToolbarProps";
import type ISortOption from "../../interface/ISortOption";
import IconButton from "../IconButton";

// The buttons above a List: the order of its items and its layout
export default function ListToolbar(props: IListToolbarProps): JSX.Element {
  function renderSortButton(option: ISortOption): JSX.Element {
    return (
      <button
        key={option.name}
        type="button"
        className="pill"
        aria-pressed={option === props.sortOption}
        onClick={() => props.onSortChange(option.name)}
      >
        {option.label}
      </button>
    );
  }

  return (
    <div className="toolbar">
      {props.sortOptions.length > 0 ? (
        <div className="pills small" role="group" aria-label="Order">
          {props.sortOptions.map((option) => renderSortButton(option))}
        </div>
      ) : (
        <></>
      )}
      <div className="layout-switch" role="group" aria-label="Layout">
        <IconButton
          icon="list"
          label="List"
          isPressed={!props.isGrid}
          onClick={() => props.onLayoutChange(LayoutEnum.List)}
        />
        <IconButton
          icon="grid"
          label="Grid"
          isPressed={props.isGrid}
          onClick={() => props.onLayoutChange(LayoutEnum.Grid)}
        />
      </div>
    </div>
  );
}
