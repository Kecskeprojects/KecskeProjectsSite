import { describe, expect, it } from "vitest";
import ResetPasswordWindowDescription from "../../../../src/components/window/WindowDescriptions/ResetPasswordWindowDescription";
import InputTypesEnum from "../../../../src/enum/InputTypesEnum";
import AccountService from "../../../../src/services/AccountService";

// The backend's ResetPasswordData binds UserName, SecretKey and Password in any case, and checks the same lengths
describe("ResetPasswordWindowDescription", () => {
  it("asks for the name, the secret key and the new password, with the backend's limits", () => {
    const inputs = new ResetPasswordWindowDescription().inputArray;

    expect(inputs.map((input) => [input.name, input.inputType, input.minLength, input.maxLength])).toEqual([
      ["username", InputTypesEnum.Text, undefined, 200],
      ["secretKey", InputTypesEnum.Text, 36, 36],
      ["password", InputTypesEnum.Password, 6, 100],
    ]);
    expect(inputs.every((input) => input.isRequired)).toBe(true);
  });

  it("resets the password through AccountService", () => {
    expect(new ResetPasswordWindowDescription().serviceFunction).toBe(AccountService.ResetPassword);
  });
});
