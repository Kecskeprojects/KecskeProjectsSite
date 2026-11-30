export default class ConvertTools {
  // Builds a model from each item of a JSON list; anything that isn't a list (a refused request has no content) gives none
  static ConvertListToType<T, TJson>(
    constructor: new (json: TJson) => T,
    rawList: unknown,
  ): Array<T> {
    if (Array.isArray(rawList)) {
      return rawList.map((item: TJson) => new constructor(item));
    }

    return [];
  }
}
