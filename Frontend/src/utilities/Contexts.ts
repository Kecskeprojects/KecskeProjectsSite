import { createContext } from "react";
import type FileDirectoryData from "../models/FileDirectoryData";
import UserContextModel from "../models/UserContextModel";

export const UserContext = createContext<UserContextModel>(
  new UserContextModel()
);

// The categories the user can open, by name, which Layout loads; nothing until they arrive
export const CategoryContext = createContext<Array<FileDirectoryData> | undefined>(undefined);
