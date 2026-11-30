export default class BackendServiceTools {
  static BuildWithTargetPath(
    action: string,
    targetPath?: string,
    identifier?: string,
  ): string {
    if (!targetPath) {
      return action;
    }

    let encodedSegments = targetPath.split("/");
    encodedSegments.push(identifier ?? "");

    encodedSegments = encodedSegments
      .filter((segment) => segment.length > 0)
      .map((segment) => encodeURIComponent(segment));

    return encodedSegments.length > 0
      ? `${action}/${encodedSegments.join("/")}`
      : action;
  }

  static BuildQuery(queryItems?: Record<string, unknown> | null): string {
    const tempItem = { ...queryItems };

    const keys = Object.keys(tempItem);
    if (keys.length == 0) {
      return "";
    }

    let query = "?";
    keys.forEach((key) => {
      const originalValue = tempItem[key];
      if (BackendServiceTools.SkipQueryParameter(originalValue)) {
        return;
      }

      // 0 and false are values too; only a missing or empty value is left out
      const value = this.SanitizeQueryParameter(originalValue);
      if (value !== undefined && value !== "") {
        query += query === "?" ? "" : "&";
        query += `${key}=${String(value)}`;
      }
    });

    if (query === "?") {
      return "";
    }

    return query;
  }

  static SkipQueryParameter(queryItem: unknown): boolean {
    const type = typeof queryItem;

    return type === "function" || queryItem === undefined || queryItem === null;
  }

  static SanitizeQueryParameter(queryItem: unknown): string | number | bigint | boolean | undefined {
    if (queryItem === undefined || queryItem === null) {
      return undefined;
    }

    if (typeof queryItem === "function") {
      return "";
    }

    if (typeof queryItem === "bigint" || typeof queryItem === "boolean" || typeof queryItem === "number") {
      return queryItem;
    }

    if (typeof queryItem === "string") {
      return encodeURIComponent(queryItem);
    }

    const stringified = JSON.stringify(queryItem);
    return encodeURIComponent(stringified);
  }
}
