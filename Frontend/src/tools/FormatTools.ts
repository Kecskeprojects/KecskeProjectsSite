import Constants from "../enum/Constants";

// In English on every device
export default class FormatTools {
  private static readonly dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
  private static readonly monthFormat = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });
  private static readonly dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  private static readonly countFormat = new Intl.NumberFormat("en-GB");
  // Without a sign for one that rounds to 0
  private static readonly percentFormat = new Intl.NumberFormat("en-GB", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: "negative",
  });

  // The same, such as "0.46"
  private static readonly ratioFormat = new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "negative",
  });

  // As Windows counts: 1024 bytes are a KB
  static formatSize(bytes: number): string {
    let value = bytes;
    let unit = 0;
    while (Math.round(value) >= 1024 && unit < Constants.SizeUnits.length - 1) {
      value /= 1024;
      unit++;
    }

    const digits = unit === 0 || value >= 99.95 ? 0 : 1;
    return `${value.toFixed(digits)} ${Constants.SizeUnits[unit]}`;
  }

  // In the device's time zone, such as "5 Mar 2024"
  static formatDate(date: Date): string {
    return FormatTools.dateFormat.format(date);
  }

  static formatMonth(date: Date): string {
    return FormatTools.monthFormat.format(date);
  }

  static formatDateTime(date: Date): string {
    return FormatTools.dateTimeFormat.format(date);
  }

  // Such as "4:07", or "1:42:05" from an hour
  static formatLength(seconds: number): string {
    const wholeSeconds = Math.round(seconds);
    const hours = Math.floor(wholeSeconds / 3600);
    const minutes = Math.floor((wholeSeconds % 3600) / 60);
    const rest = String(wholeSeconds % 60).padStart(2, "0");
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
  }

  static formatPictureSize(width: number, height: number): string {
    return `${width} × ${height}`;
  }

  static formatItemCount(count: number): string {
    return FormatTools.formatCount(count, "item");
  }

  static formatFileCount(count: number): string {
    return FormatTools.formatCount(count, "file");
  }

  static formatMonthCount(count: number): string {
    return FormatTools.formatCount(count, "month");
  }

  static formatYearCount(count: number): string {
    return FormatTools.formatCount(count, "year");
  }

  // Of a fraction: "5.3%" for 0.0528
  static formatPercent(this: void, fraction: number): string {
    return FormatTools.percentFormat.format(fraction);
  }

  static formatRatio(this: void, ratio: number): string {
    return FormatTools.ratioFormat.format(ratio);
  }

  // 100 only for the whole
  static formatShare(part: number, whole: number): string {
    return `${whole > 0 ? Math.floor((part / whole) * 100) : 0}%`;
  }

  private static formatCount(count: number, name: string): string {
    return count === 1 ? `1 ${name}` : `${FormatTools.countFormat.format(count)} ${name}s`;
  }
}
