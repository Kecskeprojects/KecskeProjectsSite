import axios, { AxiosError, AxiosHeaders, type AxiosProgressEvent } from "axios";
import Constants from "../enum/Constants";
import ResponseObject from "../models/ResponseObject";
import EnvironmentTools from "../tools/EnvironmentTools";
import LogTools from "../tools/LogTools";
import BackendServiceTools, { type QueryItems } from "../tools/services/BackendServiceTools";

// T is the JSON shape of the answer's content; unknown without one
export default class BaseService {
  // Shown, and returned as the error, when a request gets no response: the backend is down or can't be reached
  static readonly NoResponseError = "The server can't be reached. Please try again later.";

  static async Get<T = unknown>(
    route: string,
    queryItems?: QueryItems | null,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>(
      "GET",
      route,
      queryItems,
      undefined,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async Post<T = unknown>(
    route: string,
    queryItems?: QueryItems | null,
    body?: FormData | Blob,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
    signal?: AbortSignal,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>(
      "POST",
      route,
      queryItems,
      body,
      onUploadProgress,
      onDownloadProgress,
      additionalHeaders,
      signal,
    );
  }

  static async Put<T = unknown>(
    route: string,
    queryItems?: QueryItems | null,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>(
      "PUT",
      route,
      queryItems,
      body,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async Delete<T = unknown>(
    route: string,
    queryItems?: QueryItems | null,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>(
      "DELETE",
      route,
      queryItems,
      body,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async BaseFetch<T = unknown>(
    method: string,
    route: string,
    queryItems?: QueryItems | null,
    body?: FormData | Blob,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
    signal?: AbortSignal,
  ): Promise<ResponseObject<T>> {
    if (!route.startsWith("/") && !route.startsWith("\\")) {
      route = "/" + route;
    }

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
          onDownloadProgress: onDownloadProgress,
          onUploadProgress: onUploadProgress,
          signal: signal,
        },
      );

      responseBody = new ResponseObject<T>(response.data);
    } catch (error) {
      if (axios.isAxiosError<Partial<ResponseObject<T>>>(error)) {
        BaseService.ErrorHandling(route, error);

        // No response means no body, but the caller still gets an error to check
        responseBody = error.response
          ? new ResponseObject<T>(error.response.data)
          : new ResponseObject<T>({ error: BaseService.NoResponseError });
      } else {
        LogTools.setErrorNotification("Unexpected error before request!");

        responseBody = new ResponseObject<T>({ error: "Unexpected error before request!" });
      }
    }

    LogTools.DebugLog("[Success] Response From Backend:", responseBody);
    return responseBody;
  }

  // The first bytes of a file. Nothing when the request failed: only a missing server is shown, the rest is the caller's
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
      if (axios.isAxiosError<Partial<ResponseObject>>(error)) {
        BaseService.ErrorHandling(address, error);
      }

      return undefined;
    }
  }

  static ErrorHandling<T>(route: string, errorData: AxiosError<Partial<ResponseObject<T>>>): void {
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
      LogTools.setErrorNotification(BaseService.NoResponseError);
    } else {
      // Something happened in setting up the request that triggered an Error
      LogTools.DebugLog("[Error] Pre-Request Configuration Issue:", errorData.message);
    }

    // Only a response has a status; the request's own is 0 when none came
    const status = errorData.response?.status;
    const response = errorData.response?.data;
    if (response?.error && !route.startsWith(Constants.GetUserStateEndpoint)) {
      LogTools.setErrorNotification(response.error);
    }

    // 401 Unauthorized: Redirect to login with expired flag
    if (
      status === 401 &&
      !route.startsWith(Constants.GetUserStateEndpoint) &&
      !route.startsWith(Constants.LoginEndpoint)
    ) {
      window.location.replace(`${Constants.LoginRoute}?expired=true`);
    }

    // 403 Forbidden: the user is logged in but lacks the role. The error notification above
    // is enough, the user must not be logged out
  }
}
