import { describe, expect, it } from "vitest";
import LoginWindowDescription from "../../../../src/components/window/WindowDescriptions/LoginWindowDescription";
import InputTypesEnum from "../../../../src/enum/InputTypesEnum";
import AccountService from "../../../../src/services/AccountService";

// The form sends its inputs by name; the backend's LoginData binds UserName, Password and RememberMe in any case
describe("LoginWindowDescription", () => {
  it("asks for the name, the password and whether to remember the login", () => {
    const inputs = new LoginWindowDescription().inputArray;

    expect(inputs.map((input) => [input.name, input.inputType])).toEqual([
      ["username", InputTypesEnum.Text],
      ["password", InputTypesEnum.Password],
      ["rememberMe", InputTypesEnum.Checkbox],
    ]);
  });

  it("logs in through AccountService", () => {
    expect(new LoginWindowDescription().serviceFunction).toBe(AccountService.Login);
  });
});
