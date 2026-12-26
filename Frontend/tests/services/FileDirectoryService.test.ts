import { beforeEach, describe, expect, it } from "vitest";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import FileDirectoryService from "../../src/services/FileDirectoryService";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category } from "../common/Library";
import { catchNotifications } from "../common/Notifications";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

setUpFakeBackend();

beforeEach(catchNotifications);

describe("GetCategories", () => {
  it("lists the categories by name", async () => {
    answerLibrary([category("Zene", 3), category("Videók"), category("Áprilisi képek")]);

    const categories = await FileDirectoryService.GetCategories();

    expect(requests.map((request) => request.url)).toEqual([`${backendUrl}/FileDirectory/GetCategories`]);
    expect(categories?.map((x) => x.Name)).toEqual(["Áprilisi képek", "Videók", "Zene"]);
    expect(categories?.[2]).toEqual(new FileDirectoryData(category("Zene", 3)));
  });

  // An empty list would say that nothing is shared
  it("gives nothing when the request fails", async () => {
    answerEveryRequestWith(500, { error: "An unexpected error occurred." });

    expect(await FileDirectoryService.GetCategories()).toBeUndefined();
  });
});
