// The backend's answer ({ error, message, content }). BaseService builds one from the JSON, so the components can tell an
// answer from a model a service built out of one (instanceof), as EditWindowBase does. T is the content's JSON shape, which
// the service names when it asks (BaseService.Get<IAccountJson>(...))
export default class ResponseObject<T = unknown> {
  message?: string;
  error?: string;
  content?: T;

  constructor(responseJson?: Partial<ResponseObject<T>>) {
    this.message = responseJson?.message;
    this.error = responseJson?.error;
    this.content = responseJson?.content;
  }
}
