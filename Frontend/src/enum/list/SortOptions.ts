import type ISortOption from "../../interface/list/ISortOption";

const SortOptions = {
  CreatedOn: { name: "createdOn", label: "Created on", isDescendingByDefault: true },
  Name: { name: "name", label: "Name", isDescendingByDefault: false },
  Size: { name: "size", label: "Size", isDescendingByDefault: true },
} satisfies Record<string, ISortOption>;

export default SortOptions;
