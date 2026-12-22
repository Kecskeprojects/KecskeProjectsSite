// The query string's values by name
export type QueryItems = Record<string, string | number | boolean | undefined>;

export default class BackendServiceTools {
  static BuildWithTargetPath(
    action: string,
    targetPath?: string,
  ): string {
    if (!targetPath) {
      return action;
    }

    const encodedSegments = targetPath
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => encodeURIComponent(segment));

    return encodedSegments.length > 0
      ? `${action}/${encodedSegments.join("/")}`
      : action;
  }

  // 0 and false are values too; only a missing or empty value is left out
  static BuildQuery(queryItems?: QueryItems | null): string {
    const parameters = Object.entries(queryItems ?? {})
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([name, value]) => `${name}=${encodeURIComponent(String(value))}`);

    return parameters.length > 0 ? `?${parameters.join("&")}` : "";
  }
}
