// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import SidebarFileDirectoryList from "../../../src/components/sidebar/SidebarFileDirectoryList";
import LogTools from "../../../src/tools/LogTools";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, requestedFileDirectoryLists } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { renderAt } from "../../common/Rendering";
import { answerEveryRequestWith } from "../../mocks/AxiosMock";
import { setUpFakeScrolling } from "../../mocks/ScrollMock";

setUpFakeBackend();
setUpFakeScrolling();

beforeEach(catchNotifications);

afterEach(cleanup);

const fileDirectoryList = <Route path="*" element={<SidebarFileDirectoryList path="Videos" />} />;

function renderListAt(address: string, fileDirectoriesByPath: Record<string, Array<string>>): void {
  answerLibrary([], fileDirectoriesByPath);
  renderAt(address, fileDirectoryList);
}

async function findFileDirectory(name: string): Promise<HTMLElement> {
  return screen.findByRole("link", { name });
}

function listedFileDirectories(): Array<string | null> {
  return screen.getAllByRole("link").map((link) => link.textContent);
}

const eightYears = ["2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024"];

describe("SidebarFileDirectoryList", () => {
  it("shows nothing for a file directory without file directories", async () => {
    renderListAt("/files/Videos", { Videos: [] });

    await waitFor(() => expect(requestedFileDirectoryLists()).toEqual(["Videos"]));
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens the levels on the way to the current file directory, which it marks", async () => {
    renderListAt("/files/Videos/2024/Summer%20trip", {
      Videos: ["2023", "2024"],
      "Videos/2023": ["Winter"],
      "Videos/2024": ["Spring", "Summer trip"],
    });

    const current = await findFileDirectory("Summer trip");
    expect(listedFileDirectories()).toEqual(["2023", "2024", "Spring", "Summer trip"]);
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.getAttribute("href")).toBe("/files/Videos/2024/Summer%20trip");
    expect(screen.getByRole("link", { name: "2024" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps a level while it is open, and loads it again after another file directory was", async () => {
    const user = userEvent.setup();
    answerLibrary([], { Videos: ["2023", "2024"], "Videos/2024": ["Spring"] });
    renderAt(
      "/files/Videos/2024",
      <Route
        path="*"
        element={
          <>
            <SidebarFileDirectoryList path="Videos" />
            <Link to="/files/Videos">Up</Link>
          </>
        }
      />,
    );
    await user.click(await findFileDirectory("Spring"));
    await waitFor(() => expect(requestedFileDirectoryLists()).toEqual(["Videos", "Videos/2024", "Videos/2024/Spring"]));

    await user.click(await findFileDirectory("2024"));
    await user.click(await findFileDirectory("Up"));
    expect(requestedFileDirectoryLists()).toHaveLength(3);

    await user.click(await findFileDirectory("2024"));
    await waitFor(() => expect(requestedFileDirectoryLists()).toHaveLength(4));
    expect(requestedFileDirectoryLists().at(-1)).toBe("Videos/2024");
  });

  it("lists six file directories until it is asked for all", async () => {
    const user = userEvent.setup();
    renderListAt("/files/Videos", { Videos: eightYears });

    await user.click(await screen.findByRole("button", { name: "Show all 8 folders" }));
    expect(listedFileDirectories()).toEqual(eightYears);

    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(listedFileDirectories()).toEqual(eightYears.slice(0, 6));
  });

  it("gives the sixth place to the open file directory when it would be left out", async () => {
    renderListAt("/files/Videos/2024", { Videos: eightYears });

    await findFileDirectory("2024");
    expect(listedFileDirectories()).toEqual(["2017", "2018", "2019", "2020", "2021", "2024"]);
  });

  it("has no button for six file directories or fewer", async () => {
    renderListAt("/files/Videos", { Videos: eightYears.slice(0, 6) });

    await findFileDirectory("2017");
    expect(listedFileDirectories()).toHaveLength(6);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the error when the file directories can't be loaded", async () => {
    answerEveryRequestWith(500, { error: "Something went wrong!" });
    renderAt("/files/Videos", fileDirectoryList);

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Something went wrong!"));
    expect(screen.queryByRole("link")).toBeNull();
  });
});
