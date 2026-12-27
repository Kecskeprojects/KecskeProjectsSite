import type ResponseObject from "../../models/ResponseObject";

export default interface IWindowButton<T = unknown> {
  text: string;
  // What pressing it does. With one, a QuestionDialog asks before anything is sent
  warning?: string;
  serviceFunction: () => Promise<ResponseObject<T>>;
}
