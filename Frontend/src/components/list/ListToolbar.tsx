import type { JSX } from "react";
import type IListSettings from "../../interface/list/IListSettings";
import type ISortOption from "../../interface/list/ISortOption";
import IconButton from "../IconButton";

export default function ListToolbar(props: {
  settings: IListSettings;
  filter: string;
  onFilter: (filter: string) => void;
}): JSX.Element {
  function renderSortButton(option: ISortOption): JSX.Element {
    return (
      <button
        key={option.name}
        type="button"
        className="pill"
        aria-pressed={option === props.settings.sortOption}
        onClick={() => props.settings.changeSort(option)}
      >
        {option.label}
      </button>
    );
  }

  return (
    <div className="list-toolbar">
      {props.settings.sortOptions.length > 0 ? (
        <>
          <div className="sorting">
            <div className="pills small" role="group" aria-label="Order">
              {props.settings.sortOptions.map((option) => renderSortButton(option))}
            </div>
            <IconButton
              icon={props.settings.isDescending ? "descending" : "ascending"}
              label="Descending"
              isPressed={props.settings.isDescending}
              onClick={props.settings.reverse}
            />
          </div>
          <input
            type="search"
            className="list-filter"
            aria-label="Filter by name"
            placeholder="Filter by name"
            value={props.filter}
            onChange={(e) => props.onFilter(e.target.value)}
          />
        </>
      ) : null}
      <div className="layout-switch" role="group" aria-label="Layout">
        <IconButton
          icon="list"
          label="List"
          isPressed={!props.settings.isGrid}
          onClick={() => props.settings.changeLayout(false)}
        />
        <IconButton
          icon="grid"
          label="Grid"
          isPressed={props.settings.isGrid}
          onClick={() => props.settings.changeLayout(true)}
        />
      </div>
    </div>
  );
}
