import type { JSX } from "react";
import AdminPage from "../components/AdminPage";
import FirewallTabs from "../components/FirewallTabs";
import EditWindowBase from "../components/window/EditWindowBase";
import BlockAddressWindowDescription from "../components/window/WindowDescriptions/BlockAddressWindowDescription";
import useAdminPageData from "../hooks/useAdminPageData";
import SecurityService from "../services/SecurityService";

export default function ServerBlocklist(): JSX.Element {
  const { data: addresses, countChange, sendChange } = useAdminPageData(SecurityService.GetServerBlocklist);

  return (
    <AdminPage
      title="Firewall"
      lead="The addresses that can't reach the server at all, until they are removed."
      listTitle="Blocked now"
      items={addresses}
      emptyText="No address is blocked."
      onRemove={(item) => sendChange(SecurityService.RemoveFromServerBlocklist(item.Name))}
    >
      <FirewallTabs />
      <div className="page-forms">
        <section className="glass">
          <EditWindowBase windowDescription={new BlockAddressWindowDescription()} onSuccess={countChange} />
        </section>
      </div>
    </AdminPage>
  );
}
