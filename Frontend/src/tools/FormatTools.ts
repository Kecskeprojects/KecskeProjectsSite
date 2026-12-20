// Sizes, dates and counts as text, in English on every device
export default class FormatTools {
  private static readonly units = ["B", "KB", "MB", "GB", "TB"];
  private static readonly dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
  private static readonly dateTimeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
  private static readonly countFormat = new Intl.NumberFormat("en-GB");

  // As Windows counts: 1024 bytes are a KB. Three digits are enough to compare sizes
  static size(bytes: number): string {
    let value = bytes;
    let unit = 0;
    while (Math.round(value) >= 1024 && unit < FormatTools.units.length - 1) {
      value /= 1024;
      unit++;
    }

    const digits = unit === 0 || value >= 99.95 ? 0 : 1;
    return `${value.toFixed(digits)} ${FormatTools.units[unit]}`;
  }

  // In the device's time zone, such as "5 Mar 2024"
  static date(date: Date): string {
    return FormatTools.dateFormat.format(date);
  }

  // Such as "5 Mar 2024, 14:05"
  static dateTime(date: Date): string {
    return FormatTools.dateTimeFormat.format(date);
  }

  static itemCount(count: number): string {
    return count === 1 ? "1 item" : `${FormatTools.countFormat.format(count)} items`;
  }
}
