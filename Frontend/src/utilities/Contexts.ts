import { createContext } from "react";
import CategoryContextModel from "../models/CategoryContextModel";
import UserContextModel from "../models/UserContextModel";

export const UserContext = createContext<UserContextModel>(new UserContextModel());
export const CategoryContext = createContext<CategoryContextModel>(new CategoryContextModel());
