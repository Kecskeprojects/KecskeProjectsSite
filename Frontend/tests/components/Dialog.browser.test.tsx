import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode, type JSX } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import Dialog from "../../src/components/Dialog";
import "../../src/css/index.css";

const onClose = vi.fn();

beforeEach(async () => {
  onClose.mockReset();
  await page.viewport(800, 600);
});

afterEach(cleanup);

// The dialog covers the middle 400 × 300 pixels of the window. As the pages do, what is behind it stays
function pageWith(isOpen: boolean): JSX.Element {
  return (
    <StrictMode>
      <button type="button">Behind</button>
      {isOpen ? (
        <Dialog label="Test" onClose={onClose}>
          <div style={{ width: 400, height: 300 }}>
            <button type="button">Inside</button>
          </div>
        </Dialog>
      ) : (
        <></>
      )}
    </StrictMode>
  );
}

function dialog(): HTMLDialogElement {
  return screen.getByRole<HTMLDialogElement>("dialog", { name: "Test" });
}

// The browser sends a close event with the next frame it draws, which can take long while other tests run
async function waitForEvents(): Promise<void> {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

describe("Dialog", () => {
  // React mounts it twice in development, which closes it in between
  it("is open over the page as long as it is there, without telling that it closed", async () => {
    const { rerender } = render(pageWith(true));
    await waitForEvents();
    expect(dialog().matches(":modal")).toBe(true);

    rerender(pageWith(false));
    await waitForEvents();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("gives the focus back to where it was", () => {
    const { rerender } = render(pageWith(false));
    screen.getByRole("button", { name: "Behind" }).focus();

    rerender(pageWith(true));
    expect(document.activeElement?.textContent).toBe("Inside");
    rerender(pageWith(false));

    expect(document.activeElement?.textContent).toBe("Behind");
  });

  it("closes with Esc", async () => {
    render(pageWith(true));
    // The second mount closes it too, and that event is still on its way
    await waitForEvents();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it("closes with a click beside it, not with one in it", async () => {
    render(pageWith(true));

    await userEvent.click(dialog(), { position: { x: 200, y: 250 } });
    await userEvent.click(screen.getByRole("button", { name: "Inside" }));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(dialog(), { position: { x: -50, y: 100 }, force: true });
    expect(onClose).toHaveBeenCalledOnce();
  });

  // As when text is selected in it, and the button let go beside it: the browser sends a click there
  it("stays open when the press beside it started in it", () => {
    render(pageWith(true));
    const { left, top } = dialog().getBoundingClientRect();

    dialog().dispatchEvent(new MouseEvent("mousedown", { bubbles: true, clientX: left + 10, clientY: top + 10 }));
    dialog().dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: left - 10, clientY: top + 10 }));

    expect(onClose).not.toHaveBeenCalled();
  });
});
