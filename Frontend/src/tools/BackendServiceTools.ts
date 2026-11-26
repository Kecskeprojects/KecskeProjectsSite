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
      .map((segment) => BackendServiceTools.SanitizeQueryParameter(segment));

    return encodedSegments.length > 0
      ? `${action}/${encodedSegments.join("/")}`
      : action;
  }

  static BuildQuery(queryItems?: any | undefined): string {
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
        query += `${key}=${value}`;
      }
    });

    if (query === "?") {
      return "";
    }

    return query;
  }

  static SkipQueryParameter(queryItem: any): boolean {
    const type = typeof queryItem;

    return type === "function" || queryItem === undefined || queryItem === null;
  }

  static SanitizeQueryParameter(queryItem: any): any {
    if (queryItem === undefined || queryItem === null) {
      return undefined;
    }

    const type = typeof queryItem;
    if (type === "function") {
      return "";
    }

    if (type === "bigint" || type === "boolean" || type === "number") {
      return queryItem;
    }

    if (type === "string") {
      return encodeURIComponent(queryItem);
    }

    const stringified = JSON.stringify(queryItem);
    return encodeURIComponent(stringified);
  }
}
