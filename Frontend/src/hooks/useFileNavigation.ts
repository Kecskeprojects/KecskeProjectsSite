import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Constants from "../enum/Constants";
import type IFileNavigation from "../interface/viewer/IFileNavigation";
import type FileData from "../models/FileData";
import useCloseToList from "./useCloseToList";

export default function useFileNavigation(files: Array<FileData>, file: FileData): IFileNavigation {
  const navigate = useNavigate();
  const state = useLocation().state as unknown;
  const close = useCloseToList();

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
      // In place of the last one, so a single step back closes the viewer
      void navigate(target.Address, { replace: true, state });
    }
  }

  return { previous, next, upNext, open, close };
}
