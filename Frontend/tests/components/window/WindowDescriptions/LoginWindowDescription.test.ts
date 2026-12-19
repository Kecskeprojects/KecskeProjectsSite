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

  // No shortest length: what is too short is simply a wrong password
  it("requires the name and the password, up to the backend's lengths", () => {
    const [userName, password, rememberMe] = new LoginWindowDescription().inputArray;

    expect(userName).toMatchObject({ isRequired: true, maxLength: 200, autoComplete: "username" });
    expect(password).toMatchObject({ isRequired: true, maxLength: 100, autoComplete: "current-password" });
    expect(password.minLength).toBeUndefined();
    expect(rememberMe.isRequired).toBeUndefined();
  });

  it("logs in through AccountService", () => {
    expect(new LoginWindowDescription().serviceFunction).toBe(AccountService.Login);
  });
});
