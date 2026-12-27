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
  // The others are compared with the first one
  pickedFunds: Array<FundData>;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  const firstPickedFund = props.pickedFunds.at(0);
  // The label of the column the funds are sorted by. The most similar funds come first
  const [sortLabel, setSortLabel] = useState<string>(
    firstPickedFund ? Constants.FundSimilarityColumn : Constants.DefaultFundColumn,
  );
  const [isDescending, setIsDescending] = useState<boolean>(true);
  const header = useRef<HTMLTableSectionElement>(null);
  const columns = firstPickedFund
    ? FundColumns
    : FundColumns.filter(({ label }) => label !== Constants.FundSimilarityColumn);

  // Names start from A, and figures with the highest
  function sortHandler(label: string): void {
    setIsDescending(label === sortLabel ? !isDescending : label !== Constants.FundNameColumn);
    setSortLabel(label);
  }

  // The picked funds go to the top, which may be out of sight
  function pickHandler(fund: FundData): void {
    header.current?.scrollIntoView({ block: "nearest" });
    props.onPick(fund);
  }

  function sortFunds(funds: Array<FundData>): Array<FundData> {
    const column = columns.find(({ label }) => label === sortLabel);
    if (column) {
      return SortTools.sortByValue(funds, (fund) => column.getValue(fund, props.years, firstPickedFund), isDescending);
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
    const isPicked = props.pickedFunds.includes(fund);

    return (
      <tr key={fund.FundCode}>
        <th scope="row">
          <button type="button" className="fund-button" aria-pressed={isPicked} onClick={() => pickHandler(fund)}>
            {isPicked ? <span className={`fund-key picked-${props.pickedFunds.indexOf(fund) + 1}`} /> : null}
            {fund.Name}
          </button>
          <small>{fund.Details}</small>
        </th>
        {columns.map((column) => {
          const value = column.getValue(fund, props.years, firstPickedFund);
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
              "Below the name: what kind of fund it is, its price's currency, its official risk level (7 is the highest), and for how long it is meant to be kept. Of several series, which differ in their fees or currency, only the oldest is shown. Click up to three names to compare them, and to see how similarly the others move to the first.",
            )}
            {columns.map((column) => renderHeader(column.label, column.info))}
          </tr>
        </thead>
        <tbody>
          {props.pickedFunds.map((fund) => renderFund(fund))}
          {sortFunds(props.funds.filter((fund) => !props.pickedFunds.includes(fund))).map((fund) => renderFund(fund))}
        </tbody>
      </table>
    </div>
  );
}
