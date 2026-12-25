import { useEffect, useState } from "react";
import type IAdminPageData from "../interface/IAdminPageData";
import ResponseObject from "../models/ResponseObject";
import LogTools from "../tools/LogTools";

// Loads what an admin's page shows, and again after each change
export default function useAdminPageData<T>(loadData: () => Promise<T | undefined>): IAdminPageData<T> {
  const [data, setData] = useState<T>();
  const [changeCount, setChangeCount] = useState<number>(0);

  useEffect(() => {
    loadData()
      .then((newData) => setData((current) => newData ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [loadData, changeCount]);

  function countChange(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      setChangeCount((count) => count + 1);
    }
  }

  function sendChange(request: Promise<ResponseObject>): void {
    request
      .then((response) => {
        if (response.message) {
          LogTools.setSuccessNotification(response.message);
        }

        countChange(response);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }

  return { data, changeCount, countChange, sendChange };
}
