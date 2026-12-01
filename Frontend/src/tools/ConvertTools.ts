export default class ConvertTools {
  // Builds a model from each item of a JSON list; anything that isn't a list gives none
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
