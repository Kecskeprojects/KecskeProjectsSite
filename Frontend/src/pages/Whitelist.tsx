import type { JSX } from "react";
import AdminPage from "../components/AdminPage";
import Button from "../components/Button";
import FirewallTabs from "../components/FirewallTabs";
import EditWindowBase from "../components/window/EditWindowBase";
import AllowAddressWindowDescription from "../components/window/WindowDescriptions/AllowAddressWindowDescription";
import useAdminPageData from "../hooks/useAdminPageData";
import SecurityService from "../services/SecurityService";

export default function Whitelist(): JSX.Element {
  const { data: whitelist, changeCount, countChange, sendChange } = useAdminPageData(SecurityService.GetWhitelist);

  return (
    <AdminPage
      title="Firewall"
      lead="The addresses that may open Remote Desktop to the server, each for a limited time."
      listTitle="Allowed now"
      items={whitelist?.Addresses}
      emptyText="No address is allowed."
      onRemove={(item) => sendChange(SecurityService.RemoveFromWhitelist(item.Name))}
    >
      <FirewallTabs />
      <div className="firewall-forms">
        <section className="glass">
          <h2>Your address</h2>
          <p className="own-address">{whitelist?.OwnAddress ?? "\u00a0"}</p>
          <Button variant="glow" isWide onClick={() => sendChange(SecurityService.AddToWhitelist())}>
            Allow my address
          </Button>
        </section>
        <section className="glass">
          <EditWindowBase
            key={changeCount}
            windowDescription={new AllowAddressWindowDescription()}
            responseHandler={countChange}
          />
        </section>
      </div>
    </AdminPage>
  );
}
