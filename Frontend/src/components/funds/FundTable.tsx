import { useState, type JSX } from "react";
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

  // Names start from A, and figures with the highest
  function sortHandler(label: string): void {
    setIsDescending(label === sortLabel ? !isDescending : label !== Constants.FundNameColumn);
    setSortLabel(label);
  }

  function sortFunds(): Array<FundData> {
    const column = FundColumns.find(({ label }) => label === sortLabel);
    if (column) {
      return SortTools.sortByValue(props.funds, (fund) => column.getValue(fund, props.years), isDescending);
    }

    const funds = SortTools.sortByName(props.funds);
    return isDescending ? funds.toReversed() : funds;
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
          {fund.Name}
          <small>{fund.Details}</small>
        </th>
        {FundColumns.map((column) => {
          const value = column.getValue(fund, props.years);
          return <td key={column.label}>{value === undefined ? "–" : column.format(value)}</td>;
        })}
      </tr>
    );
  }

  return (
    <div className="fund-table">
      <table>
        <thead>
          <tr>
            {renderHeader(
              Constants.FundNameColumn,
              "Below the name: what the fund holds, its currency, its official risk level (7 is the highest), and for how long it is meant to be kept.",
            )}
            {FundColumns.map((column) => renderHeader(column.label, column.info))}
          </tr>
        </thead>
        <tbody>{sortFunds().map((fund) => renderFund(fund))}</tbody>
      </table>
    </div>
  );
}
