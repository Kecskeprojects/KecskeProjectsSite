import { describe, expect, it } from "vitest";
import FileDirectoryService from "../../src/services/FileDirectoryService";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category } from "../common/Library";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";
import { catchNotifications } from "../common/Notifications";

setUpFakeBackend();

describe("GetCategories", () => {
  it("lists the categories by name", async () => {
    answerLibrary([category("music", "Zene"), category("videos", "Videók"), category("albums", "Áprilisi képek")]);

    const categories = await FileDirectoryService.GetCategories();

    expect(requests.map((request) => request.url)).toEqual([`${backendUrl}/FileDirectory/GetCategories`]);
    expect(categories.map((x) => [x.Path, x.Name])).toEqual([
      ["albums", "Áprilisi képek"],
      ["videos", "Videók"],
      ["music", "Zene"],
    ]);
  });

  it("gives none when the request fails", async () => {
    catchNotifications();
    answerEveryRequestWith(403, { error: "No access!" });

    expect(await FileDirectoryService.GetCategories()).toEqual([]);
  });
});
