import type IFundJson from "./IFundJson";

export default interface IFundComparisonJson {
  funds: Array<IFundJson>;
  // Hungary's consumer price level on the same weekdays as the funds' prices, also as multiples of the first one
  relativePriceLevels: Array<number>;
}
