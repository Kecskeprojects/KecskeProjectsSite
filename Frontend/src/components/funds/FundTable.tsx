import { useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FundColumns from "../../enum/funds/FundColumns";
import type FundData from "../../models/FundData";
import SortTools from "../../tools/SortTools";
import Icon from "../Icon";
import InfoButton from "../InfoButton";

export default function FundTable(props: {
  funds: Array<FundData>;
  years: number;
  // The one the others are compared with
  pickedFund: FundData | undefined;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  // The label of the column the funds are sorted by. The most similar funds come first
  const [sortLabel, setSortLabel] = useState<string>(
    props.pickedFund ? Constants.FundSimilarityColumn : Constants.DefaultFundColumn,
  );
  const [isDescending, setIsDescending] = useState<boolean>(true);
  const header = useRef<HTMLTableSectionElement>(null);
  const columns = props.pickedFund
    ? FundColumns
    : FundColumns.filter(({ label }) => label !== Constants.FundSimilarityColumn);

  // Names start from A, and figures with the highest
  function sortHandler(label: string): void {
    setIsDescending(label === sortLabel ? !isDescending : label !== Constants.FundNameColumn);
    setSortLabel(label);
  }

  // The picked fund goes to the top, which may be out of sight
  function pickHandler(fund: FundData): void {
    header.current?.scrollIntoView({ block: "nearest" });
    props.onPick(fund);
  }

  function sortFunds(funds: Array<FundData>): Array<FundData> {
    const column = columns.find(({ label }) => label === sortLabel);
    if (column) {
      return SortTools.sortByValue(funds, (fund) => column.getValue(fund, props.years, props.pickedFund), isDescending);
    }

    const fundsByName = SortTools.sortByName(funds);
    return isDescending ? fundsByName.toReversed() : fundsByName;
  }

  function renderHeader(label: string, info: string): JSX.Element {
    const direction = isDescending ? "descending" : "ascending";
    const isSorted = label === sortLabel;

    return (
      <th key={label} scope="col" aria-sort={isSorted ? direction : undefined}>
        <button type="button" className="sort-button" onClick={() => sortHandler(label)}>
          {label}
        </button>{" "}
        {isSorted ? <Icon name={direction} /> : null}
        <InfoButton label={label} text={info} />
      </th>
    );
  }

  function renderFund(fund: FundData): JSX.Element {
    return (
      <tr key={fund.FundCode}>
        <th scope="row">
          <button
            type="button"
            className="fund-button"
            aria-pressed={fund === props.pickedFund}
            onClick={() => pickHandler(fund)}
          >
            {fund.Name}
          </button>
          <small>{fund.Details}</small>
        </th>
        {columns.map((column) => {
          const value = column.getValue(fund, props.years, props.pickedFund);
          return <td key={column.label}>{value === undefined ? "–" : column.format(value)}</td>;
        })}
      </tr>
    );
  }

  return (
    <div className="fund-table">
      <table>
        <thead ref={header}>
          <tr>
            {renderHeader(
              Constants.FundNameColumn,
              "Below the name: what the fund holds, its currency, its official risk level (7 is the highest), and for how long it is meant to be kept. Click a name to see how similarly the other funds move.",
            )}
            {columns.map((column) => renderHeader(column.label, column.info))}
          </tr>
        </thead>
        <tbody>
          {props.pickedFund ? renderFund(props.pickedFund) : null}
          {sortFunds(props.funds.filter((fund) => fund !== props.pickedFund)).map((fund) => renderFund(fund))}
        </tbody>
      </table>
    </div>
  );
}
