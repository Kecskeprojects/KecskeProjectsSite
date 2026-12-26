import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

// The answer to one request: a status with a body, or no response at all (the backend is down or can't be reached)
export type Answer = { status: number; data?: unknown } | "no response";

const originalAdapter = axios.defaults.adapter;

// Every request sent since answer was last called, in order
export const requests: Array<InternalAxiosRequestConfig> = [];

// The method and the address of each
export function sentRequests(): Array<[string | undefined, string | undefined]> {
  return requests.map(({ method, url }) => [method, url]);
}

// Replaces axios's network adapter, so requests run through the real axios but never reach the network. Each request is
// recorded and gets what answerFor returns for it (index counts from 0)
export function answer(answerFor: (config: InternalAxiosRequestConfig, index: number) => Answer): void {
  requests.length = 0;
  axios.defaults.adapter = (config) => {
    const index = requests.push(config) - 1;
    const result = answerFor(config, index);

    if (result === "no response") {
      return Promise.reject(new AxiosError("Network Error", AxiosError.ERR_NETWORK, config, {}));
    }

    const response: AxiosResponse = { data: result.data, status: result.status, statusText: "", headers: {}, config };

    // As axios's own adapters do: validateStatus decides between a response and an AxiosError
    return config.validateStatus?.(result.status)
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError("Request failed", AxiosError.ERR_BAD_RESPONSE, config, {}, response));
  };
}

export function answerEveryRequestWith(status: number, data?: unknown): void {
  answer(() => ({ status, data }));
}

export function restoreAxios(): void {
  axios.defaults.adapter = originalAdapter;
  requests.length = 0;
}
