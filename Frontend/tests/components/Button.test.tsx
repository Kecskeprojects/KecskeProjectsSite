// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Button from "../../src/components/Button";

afterEach(cleanup);

describe("Button", () => {
  // The browser's default is submit, which would send the form around any button
  it("is a plain button unless it says otherwise", () => {
    render(
      <>
        <Button>Plain</Button>
        <Button type="submit">Send</Button>
      </>,
    );

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Plain" }).type).toBe("button");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send" }).type).toBe("submit");
  });

  it("adds the variant, the width and its own class to the look", () => {
    render(
      <>
        <Button>Plain</Button>
        <Button variant="glow" isWide className="extra">
          Main
        </Button>
      </>,
    );

    expect(screen.getByRole("button", { name: "Plain" }).className).toBe("button");
    expect(screen.getByRole("button", { name: "Main" }).className).toBe("button glow wide extra");
  });
});
