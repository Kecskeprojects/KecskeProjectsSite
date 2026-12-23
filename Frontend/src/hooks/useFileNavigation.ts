import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Constants from "../enum/Constants";
import type IFileNavigation from "../interface/viewer/IFileNavigation";
import type FileData from "../models/FileData";

// From the open file to the ones before and after it in the list, also with the arrow keys, and back to the list. Whatever
// shows the file has no part in it. Another file takes the place of the last one in the browser's history
export default function useFileNavigation(files: Array<FileData>, file: FileData): IFileNavigation {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { isFromList?: boolean } | null;

  const index = files.indexOf(file);
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = files.at(index + 1);
  const upNext = files.slice(index + 1, index + 1 + Constants.UpNextLength);

  useEffect(() => {
    document.addEventListener("keydown", stepByKey);
    return () => document.removeEventListener("keydown", stepByKey);
  });

  // With another key an arrow is the browser's, such as Alt for Back. A key held down would load every file on the way
  function stepByKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
      return;
    }

    if (e.key === "ArrowLeft") {
      open(previous);
    } else if (e.key === "ArrowRight") {
      open(next);
    }
  }

  function open(target: FileData | undefined): void {
    if (target) {
      void navigate(target.getRow().address, { replace: true, state });
    }
  }

  // A file opened by its address has no list before it
  function close(): void {
    if (state?.isFromList) {
      void navigate(-1);
    } else {
      void navigate(location.pathname, { replace: true });
    }
  }

  return { previous, next, upNext, open, close };
}
