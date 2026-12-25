import type ResponseObject from "../models/ResponseObject";

export default interface IAdminPageData<T> {
  // Nothing until it is loaded
  data?: T;
  // For a change whose message is already shown
  countChange: () => void;
  sendChange: (request: Promise<ResponseObject>) => void;
}
