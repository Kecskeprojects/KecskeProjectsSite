import { describe, expect, it } from "vitest";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import { category, fileDirectory } from "../common/Library";

describe("constructor", () => {
  it("copies the backend's camelCase fields, and turns the creation time into a Date in UTC", () => {
    const data = new FileDirectoryData({
      name: "2024",
      createdAtUtc: "2026-11-27T12:00:00Z",
      path: "Videos/2024",
      roles: ["Family"],
      itemCount: 37,
    });

    expect(data).toMatchObject({
      Name: "2024",
      CreatedAtUtc: new Date(Date.UTC(2026, 10, 27, 12, 0, 0)),
      Path: "Videos/2024",
      Roles: ["Family"],
      ItemCount: 37,
    });
  });
});

describe("in a list", () => {
  it("shows in both layouts how many items it has, and leads to its page", () => {
    const summer = new FileDirectoryData(fileDirectory("Videos/Summer 2024", 37));

    expect(summer).toMatchObject({
      Key: "Videos/Summer 2024",
      Details: "37 items",
      CardDetails: "37 items",
      Icon: "fileDirectory",
      Address: "/files/Videos/Summer%202024",
      ClassName: "file-directory",
    });
  });

  it("has no icon as a category, which is shown with its letter", () => {
    expect(new FileDirectoryData(category("Videos")).Icon).toBeUndefined();
  });
});
