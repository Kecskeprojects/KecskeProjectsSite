import { useEffect, useState } from "react";
import type ResponseObject from "../models/ResponseObject";
import LogTools from "../tools/LogTools";

// Loads what an admin's page shows, and again after each change
export default function useAdminPageData<T>(loadData: () => Promise<T | undefined>): {
  // Nothing until it is loaded
  data?: T;
  // For a change whose message is already shown
  countChange: () => void;
  sendChange: (request: Promise<ResponseObject>) => void;
} {
  const [data, setData] = useState<T>();
  const [changeCount, setChangeCount] = useState<number>(0);

  useEffect(() => {
    loadData()
      .then((newData) => setData((current) => newData ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [loadData, changeCount]);

  function countChange(): void {
    setChangeCount((count) => count + 1);
  }

  function sendChange(request: Promise<ResponseObject>): void {
    request
      .then((response) => {
        if (response.message) {
          LogTools.setSuccessNotification(response.message);
          countChange();
        }
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }

  return { data, countChange, sendChange };
}
