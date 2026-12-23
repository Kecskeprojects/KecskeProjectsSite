import type { AxiosProgressEvent } from "axios";

export default interface IRequestOptions {
  // Follows how much of the body has been sent
  onUploadProgress?: (progressEvent: AxiosProgressEvent) => void;
  // Ends the request
  signal?: AbortSignal;
  // The caller shows the error itself. An ended login still leads to the login page
  isErrorSilent?: boolean;
}
