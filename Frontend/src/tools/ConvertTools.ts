export default class ConvertTools {
  // Builds a model from each item of a JSON list, whose items must be what the model's constructor takes. The list is the
  // backend's answer, which nothing checks against its type, so anything that isn't a list (a refused request has no
  // content) gives none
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
