import { createContext } from "react";
import type FileDirectoryData from "../models/FileDirectoryData";
import UserContextModel from "../models/UserContextModel";

export const UserContext = createContext<UserContextModel>(
  new UserContextModel()
);

// Nothing until Layout has loaded them
export const CategoryContext = createContext<Array<FileDirectoryData> | undefined>(undefined);
