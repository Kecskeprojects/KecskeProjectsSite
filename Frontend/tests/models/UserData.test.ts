import { describe, expect, it } from "vitest";
import UserData from "../../src/models/UserData";

const admin = new UserData({ accountId: 7, userName: "kecske", roles: ["Admin", "Uploader"] });
const withoutRoles = new UserData({ accountId: 8, userName: "anna" });

describe("constructor", () => {
  it("copies the backend's camelCase fields", () => {
    expect(admin.AccountId).toBe(7);
    expect(admin.UserName).toBe("kecske");
    expect(admin.Roles).toEqual(["Admin", "Uploader"]);
  });

  it("leaves everything empty without data", () => {
    const empty = new UserData(undefined);

    expect(empty.AccountId).toBeUndefined();
    expect(empty.UserName).toBeUndefined();
    expect(empty.Roles).toBeUndefined();
  });
});

describe("hasRole", () => {
  it("is true only for a role the user has", () => {
    expect(admin.hasRole("Admin")).toBe(true);
    expect(admin.hasRole("Family")).toBe(false);
    expect(withoutRoles.hasRole("Admin")).toBe(false);
  });
});

// RoleChecker and ComponentRoleChecker pass the roles a route or component needs
describe("hasRoles", () => {
  it("is true when nothing is required", () => {
    expect(admin.hasRoles()).toBe(true);
    expect(withoutRoles.hasRoles(undefined)).toBe(true);
  });

  it("is true when the user has any of the required roles", () => {
    expect(admin.hasRoles(["Family", "Uploader"])).toBe(true);
  });

  it("is false when the user has none of them", () => {
    expect(admin.hasRoles(["Family"])).toBe(false);
    expect(withoutRoles.hasRoles(["Admin"])).toBe(false);
  });

  it("is false for an empty list of required roles", () => {
    expect(admin.hasRoles([])).toBe(false);
  });
});
