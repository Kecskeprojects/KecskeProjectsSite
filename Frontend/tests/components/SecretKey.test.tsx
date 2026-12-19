// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SecretKey from "../../src/components/SecretKey";
import LogTools from "../../src/tools/LogTools";
import { catchNotifications } from "../common/Notifications";

const secretKey = "0b1c2d3e-0000-4000-8000-000000000000";

beforeEach(() => {
  catchNotifications();
  render(<SecretKey secretKey={secretKey} />);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SecretKey", () => {
  // userEvent.setup gives the page a clipboard, which jsdom doesn't have
  it("copies the key it shows", async () => {
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(screen.getByText(secretKey)).toBeDefined();
    await waitFor(() => expect(LogTools.setInfoNotification).toHaveBeenCalledWith("Copied"));
    expect(await navigator.clipboard.readText()).toBe(secretKey);
  });

  it("says to copy it by hand when the browser refuses", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Not allowed"));

    await user.click(screen.getByRole("button", { name: "Copy" }));

    await waitFor(() =>
      expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Couldn't copy: select it and copy it by hand"),
    );
    expect(LogTools.setInfoNotification).not.toHaveBeenCalled();
  });
});
