import { useContext, type JSX } from "react";
import PageBanner from "../components/files/PageBanner";
import List from "../components/list/List";
import { CategoryContext } from "../utilities/Contexts";

// The first page: the categories the user can open, by name
export default function Categories(): JSX.Element {
  const categories = useContext(CategoryContext);

  return (
    <>
      <PageBanner details="All the categories shared with you." />
      <List name="categories" items={categories} emptyText="Nothing is shared with you yet." />
    </>
  );
}
