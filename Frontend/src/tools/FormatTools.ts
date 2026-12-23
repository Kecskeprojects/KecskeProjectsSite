// Sizes, dates, lengths and counts as text, in English on every device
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

  // Such as "4:07", or "1:42:05" from an hour
  static length(seconds: number): string {
    const wholeSeconds = Math.round(seconds);
    const hours = Math.floor(wholeSeconds / 3600);
    const minutes = Math.floor((wholeSeconds % 3600) / 60);
    const rest = String(wholeSeconds % 60).padStart(2, "0");
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
  }

  // In pixels, such as "4032 × 3024"
  static pictureSize(width: number, height: number): string {
    return `${width} × ${height}`;
  }

  static itemCount(count: number): string {
    return FormatTools.count(count, "item");
  }

  static fileCount(count: number): string {
    return FormatTools.count(count, "file");
  }

  // Such as "45%": 100 only for the whole
  static share(part: number, whole: number): string {
    return `${whole > 0 ? Math.floor((part / whole) * 100) : 0}%`;
  }

  private static count(count: number, name: string): string {
    return count === 1 ? `1 ${name}` : `${FormatTools.countFormat.format(count)} ${name}s`;
  }
}
