import type ISortOption from "../../interface/list/ISortOption";

// The orders a list can offer. A page picks those that fit its items
const SortOptions = {
  CreatedOn: { name: "createdOn", label: "Created on", isDescendingByDefault: true },
  Name: { name: "name", label: "Name", isDescendingByDefault: false },
  Size: { name: "size", label: "Size", isDescendingByDefault: true },
} satisfies Record<string, ISortOption>;

export default SortOptions;
