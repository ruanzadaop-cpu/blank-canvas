import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, offlineGatewaySettings, resolveGatewaySettings } from "./payment-gateway.server";

const ALL_OFF = { sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false, gladepay: false, applyfy: false, masterfy: false, lxpay: false };

describe("gateway settings", () => {
  it("selects and enables LXPay when no gateway setting is saved", () => {
    expect(resolveGatewaySettings([])).toEqual({
      active: "lxpay",
      enabled: { ...ALL_OFF, lxpay: true },
    });
  });
  it("activating SigiloPay turns on SigiloPay and nothing else", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "sigilopay" },
      { key: "gateway_active_explicit", value: "true" },
      { key: "gateway_sigilopay_enabled", value: "true" },
    ])).toEqual({ active: "sigilopay", enabled: { ...ALL_OFF, sigilopay: true } });
  });
  it("keeps SigiloPay turned off when the administrator deactivates it", () => {
    expect(resolveGatewaySettings([{ key: "gateway_sigilopay_enabled", value: "false" }]).enabled.sigilopay).toBe(false);
  });
  it("ignores removed AmploPay, Atenas Pay and ParadisePags settings", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "amplopay" },
      { key: "gateway_amplopay_enabled", value: "true" },
      { key: "gateway_paradisepags_enabled", value: "true" },
      { key: "gateway_atenaspay_enabled", value: "true" },
    ])).toEqual({ active: "lxpay", enabled: { ...ALL_OFF, lxpay: true } });
  });
  it("activating SigiloPay never turns on or selects another gateway", () => {
    const settings = resolveGatewaySettings([
      { key: "gateway_active", value: "sigilopay" },
      { key: "gateway_active_explicit", value: "true" },
      { key: "gateway_sigilopay_enabled", value: "true" },
      { key: "gateway_bspay_enabled", value: "false" },
    ]);
    expect(settings.active).toBe("sigilopay");
    expect(Object.entries(settings.enabled).filter(([, v]) => v).map(([k]) => k)).toEqual(["sigilopay"]);
  });
  it("preserves an explicit administrator choice to use Iron Pay", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "ironpay" },
      { key: "gateway_active_explicit", value: "true" },
      { key: "gateway_ironpay_enabled", value: "true" },
    ])).toEqual({ active: "ironpay", enabled: { ...ALL_OFF, ironpay: true } });
  });
  it("uses LXPay when the database is unavailable", () => {
    expect(offlineGatewaySettings()).toEqual({ active: "lxpay", enabled: { ...ALL_OFF, lxpay: true }, offline: true });
  });
  it("routes identifiers by prefix", () => {
    expect(gatewayForIdentifier("cashin-x")).toBe("cashinpay");
    expect(gatewayForIdentifier("iron-x")).toBe("ironpay");
    expect(gatewayForIdentifier("lynx-x")).toBe("lynxpay");
    expect(gatewayForIdentifier("bspay-x")).toBe("bspay");
    expect(gatewayForIdentifier("glade-x")).toBe("gladepay");
    expect(gatewayForIdentifier("applyfy-x")).toBe("applyfy");
    expect(gatewayForIdentifier("masterfy-x")).toBe("masterfy");
    expect(gatewayForIdentifier("lxpay-x")).toBe("lxpay");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
    expect(gatewayForIdentifier("amplo-x")).toBeNull();
    expect(gatewayForIdentifier("paradise-x")).toBeNull();
    expect(gatewayForIdentifier("atenas-x")).toBeNull();
  });
});
