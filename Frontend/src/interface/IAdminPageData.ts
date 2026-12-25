import type ResponseObject from "../models/ResponseObject";

export default interface IAdminPageData<T> {
  // Nothing until it is loaded
  data?: T;
  // The key of a form that each change empties
  changeCount: number;
  // For the answer to a change whose message is already shown
  countChange: (response: unknown) => void;
  sendChange: (request: Promise<ResponseObject>) => void;
}
