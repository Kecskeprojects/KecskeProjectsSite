// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import FileDirectoryRows from "../../src/pages/FileDirectoryRows";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answer } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

setUpFakeBackend();
setUpFakeIntersections();

afterEach(cleanup);

it("lists the shared folders by their paths with who may open them, the missing ones first", async () => {
  const rows = [
    { path: "Videos/Private", roles: ["Family"], isMissing: false },
    { path: "Videos", roles: ["Family", "Friends"], isMissing: false },
    { path: "Videos/Renamed", roles: ["Family"], isMissing: true },
    { path: "Music", roles: [], isMissing: false },
    { path: "Gone", roles: [], isMissing: true },
  ];
  answer(({ url }) => ({ status: 200, data: { content: url === `${backendUrl}/FileDirectory/GetFileDirectoryRows` ? rows : ["Family"] } }));
  renderAt("/file-directories", <Route path="/file-directories" element={<FileDirectoryRows />} />, loggedInUser("Admin"));

  const names = await screen.findAllByRole("heading", { level: 3 });
  expect(names.map((name) => [name.textContent, name.nextElementSibling?.textContent])).toEqual([
    ["Gone", "Not found on the drive · Every account"],
    ["Videos/Renamed", "Not found on the drive · Family"],
    ["Music", "Every account"],
    ["Videos", "Family · Friends"],
    ["Videos/Private", "Family"],
  ]);
});
