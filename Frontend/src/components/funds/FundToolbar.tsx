import type { JSX } from "react";
import Constants from "../../enum/Constants";
import FormatTools from "../../tools/FormatTools";

export default function FundToolbar(props: {
  years: number;
  onYears: (years: number) => void;
  filter: string;
  onFilter: (filter: string) => void;
}): JSX.Element {
  return (
    <div className="list-toolbar">
      <div className="sorting pills small" role="group" aria-label="Period">
        {Constants.FundYears.map((years) => (
          <button
            key={years}
            type="button"
            className="pill"
            aria-pressed={years === props.years}
            onClick={() => props.onYears(years)}
          >
            {FormatTools.formatYearCount(years)}
          </button>
        ))}
      </div>
      <input
        type="search"
        className="list-filter"
        aria-label="Filter by name"
        placeholder="Filter by name"
        value={props.filter}
        onChange={(e) => props.onFilter(e.target.value)}
      />
    </div>
  );
}
