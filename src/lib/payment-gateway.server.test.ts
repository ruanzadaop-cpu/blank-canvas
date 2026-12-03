import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, offlineGatewaySettings, resolveGatewaySettings } from "./payment-gateway.server";
describe("gateway settings", () => {
  it("defaults to Iron Pay selected and enabled", () => {
    expect(resolveGatewaySettings([])).toEqual({ active: "ironpay", enabled: { amplopay: false, sigilopay: false, cashinpay: false, ironpay: true } });
  });
  it("uses Iron Pay when the database is unavailable", () => {
    expect(offlineGatewaySettings()).toEqual({
      active: "ironpay",
      enabled: { amplopay: false, sigilopay: false, cashinpay: false, ironpay: true },
      offline: true,
    });
  });
  it("preserves an explicit administrator choice to use AmploPay", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "amplopay" },
      { key: "gateway_amplopay_enabled", value: "true" },
      { key: "gateway_ironpay_enabled", value: "true" },
    ]).active).toBe("amplopay");
  });
  it("preserves an explicit administrator choice to disable Iron Pay", () => {
    expect(resolveGatewaySettings([{ key: "gateway_ironpay_enabled", value: "false" }]).enabled.ironpay).toBe(false);
  });
  it("ignores removed Atenas Pay and ParadisePags settings", () => {
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "paradisepags" }, { key: "gateway_paradisepags_enabled", value: "true" }, { key: "gateway_atenaspay_enabled", value: "true" }]))
      .toEqual({ active: "ironpay", enabled: { amplopay: false, sigilopay: false, cashinpay: false, ironpay: true } });
  });
  it("routes identifiers by prefix", () => {
    expect(gatewayForIdentifier("amplo-x")).toBe("amplopay");
    expect(gatewayForIdentifier("cashin-x")).toBe("cashinpay");
    expect(gatewayForIdentifier("iron-x")).toBe("ironpay");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
    expect(gatewayForIdentifier("paradise-x")).toBeNull();
    expect(gatewayForIdentifier("atenas-x")).toBeNull();
  });
});
