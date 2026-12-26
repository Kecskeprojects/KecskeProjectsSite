import { useContext, type JSX } from "react";
import List from "../components/list/List";
import PageBanner from "../components/PageBanner";
import useListSettings from "../hooks/useListSettings";
import { CategoryContext } from "../utilities/Contexts";

export default function Categories(): JSX.Element {
  const { categories } = useContext(CategoryContext);
  const settings = useListSettings("categories");

  return (
    <>
      <PageBanner details="All the categories shared with you." />
      <List settings={settings} items={categories} emptyText="Nothing is shared with you yet." />
    </>
  );
}
