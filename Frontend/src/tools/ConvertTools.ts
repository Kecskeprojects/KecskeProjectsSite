export default class ConvertTools {
  static ConvertListToType<T, TJson>(
    constructor: new (json: TJson) => T,
    rawList: ReadonlyArray<TJson> | undefined,
  ): Array<T> {
    if (!Array.isArray(rawList)) {
      return [];
    }

    return rawList.map((item: TJson) => new constructor(item));
  }
}
