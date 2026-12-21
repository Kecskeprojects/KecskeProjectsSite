import type { JSX } from "react";
import LayoutEnum from "../../enum/list/LayoutEnum";
import type IListToolbarProps from "../../interface/list/IListToolbarProps";
import type ISortOption from "../../interface/list/ISortOption";
import IconButton from "../IconButton";

// The buttons above a List: the order of its items, its direction, and the layout
export default function ListToolbar(props: IListToolbarProps): JSX.Element {
  function renderSortButton(option: ISortOption): JSX.Element {
    return (
      <button
        key={option.name}
        type="button"
        className="pill"
        aria-pressed={option === props.sortOption}
        onClick={() => props.onSortChange(option)}
      >
        {option.label}
      </button>
    );
  }

  return (
    <div className="toolbar">
      {props.sortOptions.length > 0 ? (
        <div className="sorting">
          <div className="pills small" role="group" aria-label="Order">
            {props.sortOptions.map((option) => renderSortButton(option))}
          </div>
          <IconButton
            icon={props.isDescending ? "descending" : "ascending"}
            label="Descending"
            isPressed={props.isDescending}
            onClick={props.onReverse}
          />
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
