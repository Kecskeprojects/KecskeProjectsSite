import type FileDirectoryData from "./FileDirectoryData";

export default class CategoryContextModel {
  // Nothing until Layout has loaded them
  categories?: Array<FileDirectoryData>;
  reloadCategories?: () => void;

  constructor(categories?: Array<FileDirectoryData>, reloadCategories?: () => void) {
    this.categories = categories;
    this.reloadCategories = reloadCategories;
  }
}
