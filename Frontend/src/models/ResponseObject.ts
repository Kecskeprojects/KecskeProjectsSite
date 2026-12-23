// T is the JSON shape of the content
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
