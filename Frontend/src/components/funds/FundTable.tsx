import { useRef, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FundColumns from "../../enum/funds/FundColumns";
import type FundData from "../../models/FundData";
import SortTools from "../../tools/SortTools";
import Icon from "../Icon";
import InfoButton from "../InfoButton";

export default function FundTable(props: { funds: Array<FundData>; years: number }): JSX.Element {
  // The label of the column the funds are sorted by
  const [sortLabel, setSortLabel] = useState<string>(Constants.DefaultFundColumn);
  const [isDescending, setIsDescending] = useState<boolean>(true);
  // The one the others are compared with
  const [pickedFund, setPickedFund] = useState<FundData>();
  const table = useRef<HTMLTableElement>(null);
  const columns = pickedFund
    ? FundColumns
    : FundColumns.filter(({ label }) => label !== Constants.FundSimilarityColumn);

  // Names start from A, and figures with the highest
  function sortHandler(label: string): void {
    setIsDescending(label === sortLabel ? !isDescending : label !== Constants.FundNameColumn);
    setSortLabel(label);
  }

  // Puts the fund at the top, and the most similar ones below it. A second click lets it go
  function pickHandler(fund: FundData): void {
    const isPicked = fund === pickedFund;
    setPickedFund(isPicked ? undefined : fund);
    setSortLabel(isPicked ? Constants.DefaultFundColumn : Constants.FundSimilarityColumn);
    setIsDescending(true);
    table.current?.scrollIntoView({ block: "start", inline: "start" });
  }

  function sortFunds(funds: Array<FundData>): Array<FundData> {
    const column = columns.find(({ label }) => label === sortLabel);
    if (column) {
      return SortTools.sortByValue(funds, (fund) => column.getValue(fund, props.years, pickedFund), isDescending);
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
            aria-pressed={fund === pickedFund}
            onClick={() => pickHandler(fund)}
          >
            {fund.Name}
          </button>
          <small>{fund.Details}</small>
        </th>
        {columns.map((column) => {
          const value = column.getValue(fund, props.years, pickedFund);
          return <td key={column.label}>{value === undefined ? "–" : column.format(value)}</td>;
        })}
      </tr>
    );
  }

  return (
    <div className="fund-table">
      <table ref={table}>
        <thead>
          <tr>
            {renderHeader(
              Constants.FundNameColumn,
              "Below the name: what the fund holds, its currency, its official risk level (7 is the highest), and for how long it is meant to be kept. Click a name to see how similarly the other funds move.",
            )}
            {columns.map((column) => renderHeader(column.label, column.info))}
          </tr>
        </thead>
        <tbody>
          {pickedFund ? renderFund(pickedFund) : null}
          {sortFunds(props.funds.filter((fund) => fund !== pickedFund)).map((fund) => renderFund(fund))}
        </tbody>
      </table>
    </div>
  );
}
