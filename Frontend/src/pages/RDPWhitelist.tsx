import type { JSX } from "react";
import AdminPage from "../components/AdminPage";
import FirewallTabs from "../components/FirewallTabs";
import EditWindowBase from "../components/window/EditWindowBase";
import AllowAddressWindowDescription from "../components/window/WindowDescriptions/AllowAddressWindowDescription";
import AllowOwnAddressWindowDescription from "../components/window/WindowDescriptions/AllowOwnAddressWindowDescription";
import useAdminPageData from "../hooks/useAdminPageData";
import SecurityService from "../services/SecurityService";

export default function RDPWhitelist(): JSX.Element {
  const { data: whitelist, countChange, sendChange } = useAdminPageData(SecurityService.GetRDPWhitelist);

  return (
    <AdminPage
      title="Firewall"
      lead="The addresses that may open Remote Desktop to the server, each for a limited time."
      listTitle="Allowed now"
      items={whitelist?.Addresses}
      emptyText="No address is allowed."
      onRemove={(item) => sendChange(SecurityService.RemoveFromRDPWhitelist(item.Name))}
    >
      <FirewallTabs />
      <div className="page-forms">
        <section className="glass">
          <EditWindowBase windowDescription={new AllowOwnAddressWindowDescription()} onSuccess={countChange}>
            <p className="own-address">{whitelist?.OwnAddress ?? "\u00a0"}</p>
          </EditWindowBase>
        </section>
        <section className="glass">
          <EditWindowBase windowDescription={new AllowAddressWindowDescription()} onSuccess={countChange} />
        </section>
      </div>
    </AdminPage>
  );
}
