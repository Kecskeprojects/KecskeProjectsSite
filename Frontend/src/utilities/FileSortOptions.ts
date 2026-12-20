import SortEnum from "../enum/SortEnum";
import type ISortOption from "../interface/ISortOption";

// The orders of what is in a file directory
const FileSortOptions: Array<ISortOption> = [
  { name: SortEnum.Newest, label: "Newest", isDescending: true },
  { name: SortEnum.Name, label: "Name" },
  { name: SortEnum.Size, label: "Size", isDescending: true },
];

export default FileSortOptions;
