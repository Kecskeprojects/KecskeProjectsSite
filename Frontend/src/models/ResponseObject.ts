// The backend's answer ({ error, message, content }); T is the content's JSON shape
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
