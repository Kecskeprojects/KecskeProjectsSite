import { useEffect, useState, type JSX } from "react";
import List from "../components/list/List";
import EditWindowBase from "../components/window/EditWindowBase";
import BlockAddressWindowDescription from "../components/window/WindowDescriptions/BlockAddressWindowDescription";
import type BlockedIpAddressData from "../models/BlockedIpAddressData";
import ResponseObject from "../models/ResponseObject";
import SecurityService from "../services/SecurityService";
import LogTools from "../tools/LogTools";

export default function Blocklist(): JSX.Element {
  const [addresses, setAddresses] = useState<Array<BlockedIpAddressData>>();
  // Each change loads the blocklist again, and empties the form, whose key it is
  const [changeCount, setChangeCount] = useState<number>(0);

  useEffect(() => {
    SecurityService.GetBlocklist()
      .then((data) => setAddresses((current) => data ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [changeCount]);

  function countChange(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      setChangeCount((count) => count + 1);
    }
  }

  function removeAddress(address: string): void {
    SecurityService.RemoveFromBlocklist(address)
      .then((response) => {
        if (response.message) {
          LogTools.setSuccessNotification(response.message);
        }

        countChange(response);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }

  return (
    <div className="admin-page">
      <header>
        <h1>Firewall</h1>
        <p>The addresses that can't reach the server at all, until they are removed.</p>
      </header>
      <div className="firewall-forms">
        <section className="glass">
          <EditWindowBase
            key={changeCount}
            windowDescription={new BlockAddressWindowDescription()}
            responseHandler={countChange}
          />
        </section>
      </div>
      <h2>Blocked now</h2>
      <List items={addresses} emptyText="No address is blocked." onRemove={(item) => removeAddress(item.Name)} />
    </div>
  );
}
