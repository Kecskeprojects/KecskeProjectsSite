import BaseService from "./BaseService";

export default class RoleService {
  static async GetRoles(this: void): Promise<Array<string> | undefined> {
    const { content } = await BaseService.Get<Array<string>>("/Role/GetRoles");
    return content;
  }
}
