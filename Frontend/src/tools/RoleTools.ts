import InputTypesEnum from "../enum/InputTypesEnum";
import type IInputForEdit from "../interface/input/IInputForEdit";

export default class RoleTools {
  // A switch for each role, named after it, so the form has those that are on
  static getInputs(roles: Array<string>, switchedOnRoles: Array<string> = []): Array<IInputForEdit> {
    return roles.map((role) => ({
      label: role,
      name: role,
      inputType: InputTypesEnum.Checkbox,
      startValue: switchedOnRoles.includes(role) ? "true" : undefined,
    }));
  }

  static getSwitchedOnRoles(roles: Array<string>, form: FormData): Array<string> {
    return roles.filter((role) => form.has(role));
  }
}
