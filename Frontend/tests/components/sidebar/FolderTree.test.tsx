// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import FolderTree from "../../../src/components/sidebar/FolderTree";
import LogTools from "../../../src/tools/LogTools";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, requestedFolders } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { renderAt } from "../../common/Rendering";
import { answerEveryRequestWith } from "../../mocks/AxiosMock";
import { setUpFakeScrolling } from "../../mocks/ScrollMock";

setUpFakeBackend();
setUpFakeScrolling();

beforeEach(catchNotifications);

afterEach(cleanup);

const tree = <Route path="*" element={<FolderTree path="Videos" />} />;

function renderTreeAt(address: string, foldersByPath: Record<string, Array<string>>): void {
  answerLibrary([], foldersByPath);
  renderAt(address, tree);
}

async function findFolder(name: string): Promise<HTMLElement> {
  return screen.findByRole("link", { name });
}

function listedFolders(): Array<string | null> {
  return screen.getAllByRole("link").map((link) => link.textContent);
}

const eightYears = ["2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024"];

describe("FolderTree", () => {
  it("shows nothing for a folder without folders", async () => {
    renderTreeAt("/files/Videos", { Videos: [] });

    await waitFor(() => expect(requestedFolders()).toEqual(["Videos"]));
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens the levels on the way to the current folder, which it marks", async () => {
    renderTreeAt("/files/Videos/2024/Summer%20trip", {
      Videos: ["2023", "2024"],
      "Videos/2023": ["Winter"],
      "Videos/2024": ["Spring", "Summer trip"],
    });

    const current = await findFolder("Summer trip");
    expect(listedFolders()).toEqual(["2023", "2024", "Spring", "Summer trip"]);
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.getAttribute("href")).toBe("/files/Videos/2024/Summer%20trip");
    expect(screen.getByRole("link", { name: "2024" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps a level while it is open, and loads it again after another folder was", async () => {
    const user = userEvent.setup();
    answerLibrary([], { Videos: ["2023", "2024"], "Videos/2024": ["Spring"] });
    renderAt(
      "/files/Videos/2024",
      <Route
        path="*"
        element={
          <>
            <FolderTree path="Videos" />
            <Link to="/files/Videos">Up</Link>
          </>
        }
      />,
    );
    await user.click(await findFolder("Spring"));
    await waitFor(() => expect(requestedFolders()).toEqual(["Videos", "Videos/2024", "Videos/2024/Spring"]));

    await user.click(await findFolder("2024"));
    await user.click(await findFolder("Up"));
    expect(requestedFolders()).toHaveLength(3);

    await user.click(await findFolder("2024"));
    await waitFor(() => expect(requestedFolders()).toHaveLength(4));
    expect(requestedFolders().at(-1)).toBe("Videos/2024");
  });

  it("lists six folders until it is asked for all", async () => {
    const user = userEvent.setup();
    renderTreeAt("/files/Videos", { Videos: eightYears });

    await user.click(await screen.findByRole("button", { name: "Show all 8 folders" }));
    expect(listedFolders()).toEqual(eightYears);

    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(listedFolders()).toEqual(eightYears.slice(0, 6));
  });

  it("gives the sixth place to the open folder when it would be left out", async () => {
    renderTreeAt("/files/Videos/2024", { Videos: eightYears });

    await findFolder("2024");
    expect(listedFolders()).toEqual(["2017", "2018", "2019", "2020", "2021", "2024"]);
  });

  it("has no button for six folders or fewer", async () => {
    renderTreeAt("/files/Videos", { Videos: eightYears.slice(0, 6) });

    await findFolder("2017");
    expect(listedFolders()).toHaveLength(6);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the error when the folders can't be loaded", async () => {
    answerEveryRequestWith(500, { error: "Something went wrong!" });
    renderAt("/files/Videos", tree);

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Something went wrong!"));
    expect(screen.queryByRole("link")).toBeNull();
  });
});
