import type ResponseObject from "../models/ResponseObject";
import BaseService from "./BaseService";

export default class SecurityService {
  static AddToWhitelist(ip?: string): Promise<ResponseObject> {
    const queryItems = {
      address: ip,
    };

    return BaseService.Post("/Security/AddToWhitelist", queryItems);
  }
}
