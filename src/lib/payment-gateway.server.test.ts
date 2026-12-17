import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, offlineGatewaySettings, resolveGatewaySettings } from "./payment-gateway.server";
describe("gateway settings", () => {
  it("defaults to AmploPay selected and enabled", () => {
    expect(resolveGatewaySettings([])).toEqual({ active: "amplopay", enabled: { amplopay: true, sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false } });
  });
  it("uses AmploPay when the database is unavailable", () => {
    expect(offlineGatewaySettings()).toEqual({
      active: "amplopay",
      enabled: { amplopay: true, sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false },
      offline: true,
    });
  });
  it("switches a saved SigiloPay selection to AmploPay", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "sigilopay" },
      { key: "gateway_sigilopay_enabled", value: "true" },
      { key: "gateway_amplopay_enabled", value: "false" },
    ])).toMatchObject({ active: "amplopay", enabled: { amplopay: true } });
  });
  it("preserves an explicit administrator choice to use Iron Pay", () => {
    expect(resolveGatewaySettings([
      { key: "gateway_active", value: "ironpay" },
      { key: "gateway_amplopay_enabled", value: "true" },
      { key: "gateway_ironpay_enabled", value: "true" },
    ]).active).toBe("ironpay");
  });
  it("preserves an explicit administrator choice to disable AmploPay", () => {
    expect(resolveGatewaySettings([{ key: "gateway_amplopay_enabled", value: "false" }]).enabled.amplopay).toBe(false);
  });
  it("ignores removed Atenas Pay and ParadisePags settings", () => {
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "paradisepags" }, { key: "gateway_paradisepags_enabled", value: "true" }, { key: "gateway_atenaspay_enabled", value: "true" }]))
      .toEqual({ active: "amplopay", enabled: { amplopay: true, sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false } });
  });
  it("keeps LynxPayments off until the administrator turns it on and selects it", () => {
    expect(resolveGatewaySettings([]).enabled.lynxpay).toBe(false);
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "lynxpay" }, { key: "gateway_lynxpay_enabled", value: "true" }]))
      .toMatchObject({ active: "lynxpay", enabled: { lynxpay: true } });
  });
  it("keeps BSPay off until the administrator turns it on and selects it", () => {
    expect(resolveGatewaySettings([]).enabled.bspay).toBe(false);
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "bspay" }, { key: "gateway_bspay_enabled", value: "true" }]))
      .toMatchObject({ active: "bspay", enabled: { bspay: true } });
  });
  it("routes identifiers by prefix", () => {
    expect(gatewayForIdentifier("amplo-x")).toBe("amplopay");
    expect(gatewayForIdentifier("cashin-x")).toBe("cashinpay");
    expect(gatewayForIdentifier("iron-x")).toBe("ironpay");
    expect(gatewayForIdentifier("lynx-x")).toBe("lynxpay");
    expect(gatewayForIdentifier("bspay-x")).toBe("bspay");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
    expect(gatewayForIdentifier("paradise-x")).toBeNull();
    expect(gatewayForIdentifier("atenas-x")).toBeNull();
  });
});
