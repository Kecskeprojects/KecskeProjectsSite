import type ICategoryJson from "../interface/ICategoryJson";

export default class CategoryData {
  Path: string;
  Name: string;

  constructor(data: ICategoryJson) {
    this.Path = data.relativePath ?? "";
    this.Name = data.displayName ?? this.Path;
  }
}
