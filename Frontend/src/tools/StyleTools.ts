export default class StyleTools {
  // An element's class names, without the missing ones
  static joinClasses(...names: Array<string | false | undefined>): string {
    return names.filter(Boolean).join(" ");
  }

  // Two neighboring colors, always the same ones for a name
  static getNameGradient(name: string): string {
    const sum = Array.from(name).reduce((value, letter) => (value * 31 + letter.charCodeAt(0)) >>> 0, 0);
    const hue = sum % 360;
    return `linear-gradient(135deg, hsl(${hue} 70% 58%), hsl(${hue + 50} 75% 48%))`;
  }
}
