// The backend's answer ({ error, message, content }). BaseService builds one from the JSON, so the components can tell an
// answer from a model a service built out of one (instanceof), as EditWindowBase does
export default class ResponseObject {
  message?: string;
  error?: string;
  content?: any;

  constructor(responseJson?: Partial<ResponseObject>) {
    this.message = responseJson?.message;
    this.error = responseJson?.error;
    this.content = responseJson?.content;
  }
}
