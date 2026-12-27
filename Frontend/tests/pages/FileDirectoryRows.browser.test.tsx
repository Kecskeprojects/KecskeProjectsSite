import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import { userEvent } from "vitest/browser";
import "../../src/css/index.css";
import type IFileDirectoryJson from "../../src/interface/json/IFileDirectoryJson";
import type IFileDirectoryRowJson from "../../src/interface/json/IFileDirectoryRowJson";
import Layout from "../../src/layout/Layout";
import FileDirectoryRows from "../../src/pages/FileDirectoryRows";
import LogTools from "../../src/tools/LogTools";
import { dialogButtonNames, pressAndConfirm, switchRole } from "../common/Dialogs";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category } from "../common/Library";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

let rows: Array<IFileDirectoryRowJson>;

let categories: Array<IFileDirectoryJson>;

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  rows = [
    { path: "Videos", roles: ["Family", "Friends"], isMissing: false },
    { path: "Videos/Home & garden", roles: ["Family"], isMissing: false },
    { path: "Renamed", roles: ["Family"], isMissing: true },
  ];
  categories = [category("Videos", 12)];
  answerLibrary(categories, {}, ({ url }) => {
    switch (url) {
      case `${backendUrl}/FileDirectory/GetFileDirectoryRows`:
        return { status: 200, data: { content: rows } };
      case `${backendUrl}/Role/GetRoles`:
        return { status: 200, data: { content: ["Admin", "Family", "Friends"] } };
      default:
        return { status: 200, data: { message: "The folder has been saved." } };
    }
  });
});

afterEach(cleanup);

function openPage(): void {
  renderAt(
    "/file-directories",
    <Route path="/" element={<Layout />}>
      <Route path="file-directories" element={<FileDirectoryRows />} />
    </Route>,
    loggedInUser("Admin"),
  );
}

// By its title, as the sidebar has a link to the category too
async function openRow(path: string): Promise<void> {
  openPage();
  await userEvent.click(await screen.findByRole("heading", { name: path }));
  await screen.findByRole("dialog", { name: path });
}

async function openEmptyDialog(): Promise<void> {
  openPage();
  await userEvent.click(await screen.findByRole("button", { name: "Share a folder" }));
  await screen.findByRole("dialog", { name: "Share a folder" });
}

async function pressButton(name: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name }));
}

function sentChanges(): Array<[string | undefined, string | undefined, Array<FormDataEntryValue> | undefined]> {
  return requests
    .filter(({ method }) => method !== "get")
    .map(({ method, url, data }) => [method, url, (data as FormData | undefined)?.getAll("roles")]);
}

function requestCount(address: string): number {
  return requests.filter(({ url }) => url === `${backendUrl}${address}`).length;
}

it("lists the shared folders by their paths with who may open them, the missing ones first", async () => {
  rows = [
    { path: "Videos/Private", roles: ["Family"], isMissing: false },
    { path: "Videos", roles: ["Family", "Friends"], isMissing: false },
    { path: "Videos/Renamed", roles: ["Family"], isMissing: true },
    { path: "Music", roles: [], isMissing: false },
    { path: "Gone", roles: [], isMissing: true },
  ];
  openPage();

  const names = await screen.findAllByRole("heading", { level: 2 });
  expect(names.map((name) => [name.textContent, name.nextElementSibling?.textContent])).toEqual([
    ["Gone", "Not found on the drive · Every account"],
    ["Videos/Renamed", "Not found on the drive · Family"],
    ["Music", "Every account"],
    ["Videos", "Family · Friends"],
    ["Videos/Private", "Family"],
  ]);
});

describe("the dialog of a shared folder", () => {
  it("shares the typed folder with the chosen roles, and the sidebar shows it", async () => {
    await openEmptyDialog();
    expect(dialogButtonNames()).toEqual(["Close", "Share the folder"]);

    await userEvent.type(screen.getByLabelText(/^Path/), "New pictures/2026 ");
    await switchRole("Friends");
    categories.push(category("New pictures"));
    await userEvent.click(screen.getByRole("button", { name: "Share the folder" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentChanges()).toEqual([["put", `${backendUrl}/FileDirectory/SaveFileDirectoryRow/New%20pictures/2026`, ["Friends"]]]);
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("The folder has been saved.");
    // Hidden, as the window is as narrow as a phone's
    expect(await screen.findByRole("link", { name: /^New pictures/, hidden: true })).toBeDefined();
    expect(requestCount("/FileDirectory/GetFileDirectoryRows")).toBe(2);
    expect(screen.getByTestId("location").textContent).toBe("/file-directories");
  });

  it("starts with a folder's roles, and saves the changed ones", async () => {
    await openRow("Videos/Home & garden");
    expect(screen.getAllByRole<HTMLInputElement>("checkbox").map((role) => role.checked)).toEqual([false, true, false]);
    expect(screen.queryByLabelText(/^Path/)).toBeNull();

    await switchRole("Family");
    await switchRole("Admin");
    await userEvent.click(screen.getByRole("button", { name: "Save the roles" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentChanges()).toEqual([["put", `${backendUrl}/FileDirectory/SaveFileDirectoryRow/Videos/Home%20%26%20garden`, ["Admin"]]]);
  });

  // The button says what removing the row means for the folder. A missing one can only be removed, and nobody loses it
  it.each([
    ["Videos", ["Close", "Save the roles", "Stop sharing"], pressAndConfirm, "Videos"],
    ["Videos/Home & garden", ["Close", "Save the roles", "Remove the restriction"], pressAndConfirm, "Videos/Home%20%26%20garden"],
    ["Renamed", ["Close", "Remove from the list"], pressButton, "Renamed"],
  ])("removes %s with the last of its buttons", async (path, buttonNames, press, encodedPath) => {
    await openRow(path);
    expect(dialogButtonNames()).toEqual(buttonNames);

    await press(buttonNames[buttonNames.length - 1]);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentChanges()).toEqual([["delete", `${backendUrl}/FileDirectory/RemoveFileDirectoryRow/${encodedPath}`, undefined]]);
    expect(requestCount("/FileDirectory/GetCategories")).toBe(2);
  });

  // Such as a misspelled one, or one in a forbidden category
  it("stays open with what was typed when the folder is refused", async () => {
    await openEmptyDialog();
    await userEvent.type(screen.getByLabelText(/^Path/), "Secret");
    await switchRole("Friends");
    answerEveryRequestWith(404, { error: "This file or directory does not exist, or you have no access to it." });

    await userEvent.click(screen.getByRole("button", { name: "Share the folder" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledOnce());
    expect(screen.getByLabelText<HTMLInputElement>(/^Path/).value).toBe("Secret");
    expect(screen.getByLabelText<HTMLInputElement>("Friends").checked).toBe(true);
  });
});
