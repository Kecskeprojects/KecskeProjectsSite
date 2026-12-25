import type ResponseObject from "../../models/ResponseObject";

export default interface IWindowButton<T = unknown> {
  text: string;
  serviceFunction: () => Promise<ResponseObject<T>>;
}
