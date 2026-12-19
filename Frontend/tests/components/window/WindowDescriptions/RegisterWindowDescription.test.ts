import { describe, expect, it } from "vitest";
import RegisterWindowDescription from "../../../../src/components/window/WindowDescriptions/RegisterWindowDescription";
import InputTypesEnum from "../../../../src/enum/InputTypesEnum";
import AccountService from "../../../../src/services/AccountService";

// The backend's RegisterData binds UserName and Password in any case, and checks the same lengths (CredentialsData)
describe("RegisterWindowDescription", () => {
  it("asks for the name and the password, with the backend's limits", () => {
    const inputs = new RegisterWindowDescription().inputArray;

    expect(inputs.map((input) => [input.name, input.inputType, input.minLength, input.maxLength])).toEqual([
      ["username", InputTypesEnum.Text, undefined, 200],
      ["password", InputTypesEnum.Password, 6, 100],
    ]);
    expect(inputs.every((input) => input.isRequired)).toBe(true);
  });

  it("registers through AccountService", () => {
    expect(new RegisterWindowDescription().serviceFunction).toBe(AccountService.Register);
  });
});
