import type { JSX } from "react";
import FundColumns from "../../enum/funds/FundColumns";
import type FundData from "../../models/FundData";
import InfoButton from "../InfoButton";

export default function FundTable(props: { funds: Array<FundData>; years: number }): JSX.Element {
  function renderHeader(label: string, info: string): JSX.Element {
    return (
      <th key={label} scope="col">
        {label} <InfoButton label={label} text={info} />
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
              "Fund",
              "Below the name: what the fund holds, its currency, its official risk level (7 is the highest), and for how long it is meant to be kept.",
            )}
            {FundColumns.map((column) => renderHeader(column.label, column.info))}
          </tr>
        </thead>
        <tbody>{props.funds.map((fund) => renderFund(fund))}</tbody>
      </table>
    </div>
  );
}
