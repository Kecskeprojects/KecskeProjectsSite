import { useEffect, useState, type JSX } from "react";
import Button from "../components/Button";
import List from "../components/list/List";
import EditWindowBase from "../components/window/EditWindowBase";
import AllowAddressWindowDescription from "../components/window/WindowDescriptions/AllowAddressWindowDescription";
import ResponseObject from "../models/ResponseObject";
import type WhitelistData from "../models/WhitelistData";
import SecurityService from "../services/SecurityService";
import LogTools from "../tools/LogTools";

export default function Firewall(): JSX.Element {
  const [whitelist, setWhitelist] = useState<WhitelistData>();
  // Each change loads the whitelist again, and empties the form, whose key it is
  const [changeCount, setChangeCount] = useState<number>(0);

  useEffect(() => {
    SecurityService.GetWhitelist()
      .then((data) => setWhitelist((current) => data ?? current))
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [changeCount]);

  function countChange(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      setChangeCount((count) => count + 1);
    }
  }

  function sendChange(request: Promise<ResponseObject>): void {
    request
      .then((response) => {
        if (response.message) {
          LogTools.setSuccessNotification(response.message);
        }

        countChange(response);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }

  return (
    <div className="firewall-page">
      <header>
        <h1>Firewall</h1>
        <p>The addresses that may open Remote Desktop to the server, each for a limited time.</p>
      </header>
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
            windowDescriptionClass={AllowAddressWindowDescription}
            responseHandler={countChange}
          />
        </section>
      </div>
      <h2>Allowed now</h2>
      <List
        items={whitelist?.Addresses}
        emptyText="No address is allowed."
        onRemove={(item) => sendChange(SecurityService.RemoveFromWhitelist(item.Name))}
      />
    </div>
  );
}
