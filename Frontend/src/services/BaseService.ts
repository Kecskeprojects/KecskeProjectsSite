import axios, { AxiosError, AxiosHeaders, type AxiosProgressEvent } from "axios";
import Constants from "../enum/Constants";
import ResponseObject from "../models/ResponseObject";
import BackendServiceTools from "../tools/BackendServiceTools";
import EnvironmentTools from "../tools/EnvironmentTools";
import LogTools from "../tools/LogTools";

// The query string's values by name (BackendServiceTools.BuildQuery leaves out the missing ones)
type QueryItems = Record<string, unknown>;

// Every request takes the JSON shape of the answer's content as T (Get<IAccountJson>(...)); without it, the content is unknown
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
    body?: FormData,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject<T>> {
    return BaseService.BaseFetch<T>(
      "POST",
      route,
      queryItems,
      body,
      onUploadProgress,
      onDownloadProgress,
      additionalHeaders,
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
    body?: FormData,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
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
        },
      );

      responseBody = new ResponseObject<T>(response.data);
    } catch (error) {
      if (axios.isAxiosError<Partial<ResponseObject<T>>>(error)) {
        BaseService.ErrorHandling(route, error);

        // Without a response there is no body, but the caller still gets an error to check, as it does for an error status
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

  static ErrorHandling<T>(route: string, errorData: AxiosError<Partial<ResponseObject<T>>>): void {
    // The details go to the console as they are, so the browser shows objects expandable. In a template string the
    // response's body printed as "[object Object]" (until 2026-11-30)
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

    // Only a response has a status to act on. The request's own status, which this fell back to, is 0 when no response came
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

    // 403 Forbidden: the user is logged in but lacks access. The error notification above
    // is enough, the user must not be logged out
  }
}
