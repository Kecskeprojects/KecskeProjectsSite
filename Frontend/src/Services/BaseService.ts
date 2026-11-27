import axios, { AxiosHeaders, type AxiosProgressEvent } from "axios";
import Constants from "../enum/Constants";
import type ResponseObject from "../models/ResponseObject";
import BackendServiceTools from "../tools/BackendServiceTools";
import EnvironmentTools from "../tools/EnvironmentTools";
import LogTools from "../tools/LogTools";

export default class BaseService {
  // Shown, and returned as the error, when a request gets no response: the backend is down or can't be reached
  static readonly NoResponseError = "The server can't be reached. Please try again later.";

  static async Get(
    route: string,
    queryItems?: any,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject> {
    return BaseService.BaseFetch(
      "GET",
      route,
      queryItems,
      undefined,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async Post(
    route: string,
    queryItems?: any,
    body?: FormData,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject> {
    return BaseService.BaseFetch(
      "POST",
      route,
      queryItems,
      body,
      onUploadProgress,
      onDownloadProgress,
      additionalHeaders,
    );
  }

  static async Put(
    route: string,
    queryItems?: any,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject> {
    return BaseService.BaseFetch(
      "PUT",
      route,
      queryItems,
      body,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async Delete(
    route: string,
    queryItems?: any,
    body?: FormData,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject> {
    return BaseService.BaseFetch(
      "DELETE",
      route,
      queryItems,
      body,
      undefined,
      undefined,
      additionalHeaders,
    );
  }

  static async BaseFetch(
    method: string,
    route: string,
    queryItems?: any,
    body?: FormData,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
    onDownloadProgress?: (progressEvent: AxiosProgressEvent) => void,
    additionalHeaders?: AxiosHeaders,
  ): Promise<ResponseObject> {
    if (!route.startsWith("/") && !route.startsWith("\\")) {
      route = "/" + route;
    }

    const query = BackendServiceTools.BuildQuery(queryItems);

    let responseBody;
    try {
      const response = await axios(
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

      responseBody = response?.data as ResponseObject;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        BaseService.ErrorHandling(route, error);

        // Without a response there is no body, but the caller still gets an error to check, as it does for an error status
        responseBody = error.response
          ? (error.response.data as ResponseObject)
          : ({ error: BaseService.NoResponseError } as ResponseObject);
      } else {
        LogTools.setErrorNotification("Unexpected error before request!");

        responseBody = {
          error: "Unexpected error before request!",
        } as ResponseObject;
      }
    }

    LogTools.DebugLog("[Success] Response From Backend:", responseBody);
    return responseBody;
  }

  static ErrorHandling(route: string, errorData: any): void {
    if (errorData.response) {
      // The request was made and the server responded with a status code
      LogTools.DebugLog(
        "[Error] Response From Backend:",
        `${errorData.response.data}\n${errorData.response.status}`,
      );
    } else if (errorData.request) {
      // The request was made but no response was received
      // `error.request` is an instance of XMLHttpRequest
      LogTools.DebugLog(
        "[Error] No Response From Backend:",
        `${errorData.request}`,
      );
      LogTools.setErrorNotification(BaseService.NoResponseError);
    } else {
      // Something happened in setting up the request that triggered an Error
      LogTools.DebugLog(
        "[Error] Pre-Request Configuration Issue:",
        `${errorData.message}`,
      );
    }

    const status = errorData?.response?.status
      ? errorData?.response?.status
      : errorData?.request?.status;
    const response = errorData?.response?.data as ResponseObject;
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
