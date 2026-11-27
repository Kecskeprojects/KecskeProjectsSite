import { describe, expect, it } from "vitest";
import InputTypesEnum from "../../../src/enum/InputTypesEnum";
import InputTypeDefinitions from "../../../src/components/input/InputTypeDefinitions";

describe("getType", () => {
  // A checked checkbox sends its value; the browser's default "on" is no bool the backend can read
  it("gives the checkbox the value true", () => {
    const checkbox = InputTypeDefinitions.getType(InputTypesEnum.Checkbox);

    expect(checkbox?.typeText).toBe("checkbox");
    expect(checkbox?.value).toBe("true");
  });

  it("gives the other inputs no fixed value, so they send what was typed", () => {
    for (const typeName of [InputTypesEnum.Text, InputTypesEnum.Password, InputTypesEnum.File]) {
      expect(InputTypeDefinitions.getType(typeName)?.value).toBeUndefined();
    }
  });

  // It declared the flag without setting it, so a "disabled" field could be typed in (fixed 2026-11-27)
  it("makes the disabled input disabled", () => {
    expect(InputTypeDefinitions.getType(InputTypesEnum.Disabled)?.disabled).toBe(true);
  });

  it("finds nothing for an unknown type", () => {
    expect(InputTypeDefinitions.getType("unknown")).toBeUndefined();
  });
});
