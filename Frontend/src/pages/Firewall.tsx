import { useEffect, useState, type JSX } from "react";
import Button from "../components/Button";
import EditWindowBase from "../components/window/EditWindowBase";
import AllowAddressWindowDescription from "../components/window/WindowDescriptions/AllowAddressWindowDescription";
import type WhitelistData from "../models/WhitelistData";
import SecurityService from "../services/SecurityService";
import LogTools from "../tools/LogTools";

export default function Firewall(): JSX.Element {
  const [whitelist, setWhitelist] = useState<WhitelistData>();

  useEffect(() => {
    SecurityService.GetWhitelist()
      .then(setWhitelist)
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, []);

  function allowOwnAddress(): void {
    SecurityService.AddToWhitelist()
      .then((response) => {
        if (response.message) {
          LogTools.setSuccessNotification(response.message);
        }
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
          <Button variant="glow" isWide onClick={allowOwnAddress}>
            Allow my address
          </Button>
        </section>
        <section className="glass">
          <EditWindowBase windowDescriptionClass={AllowAddressWindowDescription} responseHandler={() => {}} />
        </section>
      </div>
    </div>
  );
}
