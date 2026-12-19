export default class StyleTools {
  // An element's class names, without the missing ones
  static joinClasses(...names: Array<string | false | undefined>): string {
    return names.filter(Boolean).join(" ");
  }
}
