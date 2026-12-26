import axios, { AxiosError, AxiosHeaders, type AxiosProgressEvent } from "axios";
import Constants from "../enum/Constants";
import type IQueryItems from "../interface/IQueryItems";
import ResponseObject from "../models/ResponseObject";
import BackendServiceTools from "../tools/BackendServiceTools";
import EnvironmentTools from "../tools/EnvironmentTools";
import LogTools from "../tools/LogTools";

export default class BaseService {
  static async Get<T = unknown>(
    route: string,
    queryItems?: IQueryItems | null,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>("GET", route, queryItems, undefined, undefined, additionalHeaders);
  }

  static async Post<T = unknown>(
    route: string,
    queryItems?: IQueryItems | null,
    body?: FormData | Blob,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
    signal?: AbortSignal,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>("POST", route, queryItems, body, onUploadProgress, additionalHeaders, signal);
  }

  static async Put<T = unknown>(
    route: string,
    queryItems?: IQueryItems | null,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>("PUT", route, queryItems, body, undefined, additionalHeaders);
  }

  static async Delete<T = unknown>(
    route: string,
    queryItems?: IQueryItems | null,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>("DELETE", route, queryItems, body, undefined, additionalHeaders);
  }

  static async BaseFetch<T = unknown>(
    method: string,
    route: string,
    queryItems?: IQueryItems | null,
    body?: FormData | Blob,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
    signal?: AbortSignal,
  ): Promise<ResponseObject<T>> {
    const query = BackendServiceTools.BuildQuery(queryItems);

    let responseBody: ResponseObject<T>;
    try {
      const response = await axios<Partial<ResponseObject<T>>>(
        `${EnvironmentTools.getBackendRoute()}${route}${query}`,
        {
          method: method,
          withCredentials: true,
          headers: additionalHeaders,
          data: body,
          validateStatus: (status) => status < 400,
          onUploadProgress: onUploadProgress,
          signal: signal,
        },
      );

      responseBody = new ResponseObject<T>(response.data);
    } catch (error) {
      // Such as a missing setting. The caller shows its text
      if (!axios.isAxiosError<Partial<ResponseObject<T>>>(error)) {
        throw error;
      }

      responseBody = new ResponseObject<T>(error.response?.data);
      // An empty answer, or a page of IIS itself, would pass for a success without one
      responseBody.error ??= error.response ? Constants.UnexpectedError : Constants.NoResponseError;
      BaseService.ErrorHandling(route, error, responseBody.error);
    }

    LogTools.DebugLog("[Success] Response From Backend:", responseBody);
    return responseBody;
  }

  // Shows no error but that of a missing server: the rest is the caller's to show
  static async GetFirstBytes(address: string, length: number): Promise<ArrayBuffer | undefined> {
    try {
      const response = await axios<ArrayBuffer>(address, {
        withCredentials: true,
        headers: { Range: `bytes=0-${length - 1}` },
        responseType: "arraybuffer",
        validateStatus: (status) => status < 400,
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        BaseService.ErrorHandling(address, error);
      }

      return undefined;
    }
  }

  static ErrorHandling(route: string, errorData: AxiosError, message?: string): void {
    // Whoever cancelled the request needs no message about it
    if (errorData.code === AxiosError.ERR_CANCELED) {
      return;
    }

    // Objects as they are, so the console shows them expandable
    if (errorData.response) {
      // The request was made and the server responded with a status code
      LogTools.DebugLog("[Error] Response From Backend:", {
        status: errorData.response.status,
        data: errorData.response.data,
      });
    } else if (errorData.request) {
      // The request was made but no response was received; `error.request` is the XMLHttpRequest
      LogTools.DebugLog("[Error] No Response From Backend:", errorData.request);
      LogTools.setErrorNotification(Constants.NoResponseError);
    } else {
      // Something happened in setting up the request that triggered an Error
      LogTools.DebugLog("[Error] Pre-Request Configuration Issue:", errorData.message);
    }

    // Only a response has a status; the request's own is 0 when none came
    const status = errorData.response?.status;

    // Only the answer that nobody is logged in
    if (status === 401 && route.startsWith(Constants.GetUserStateEndpoint)) {
      return;
    }

    if (errorData.response && message) {
      LogTools.setErrorNotification(message);
    }

    // 401 Unauthorized: Redirect to login with expired flag
    if (status === 401 && !route.startsWith(Constants.LoginEndpoint)) {
      window.location.replace(`${Constants.LoginRoute}?expired=true`);
    }

    // 403 Forbidden: only the role is missing, so the user stays logged in
  }
}
