// The backend's answer ({ error, message, content }); T is the content's JSON shape
export default class ResponseObject<T = unknown> {
  message?: string;
  error?: string;
  content?: T;
  // Of the HTTP response; nothing if the server didn't answer
  status?: number;

  constructor(responseJson?: Partial<ResponseObject<T>>, status?: number) {
    this.message = responseJson?.message;
    this.error = responseJson?.error;
    this.content = responseJson?.content;
    this.status = status;
  }
}
