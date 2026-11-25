import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, resolveGatewaySettings } from "./payment-gateway.server";
describe("gateway settings", () => {
  it("defaults to AmploPay selected but disabled until validated", () => {
    expect(resolveGatewaySettings([])).toEqual({ active: "amplopay", enabled: { amplopay: false, sigilopay: false, cashinpay: false } });
  });
  it("ignores removed Atenas Pay and ParadisePags settings", () => {
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "paradisepags" }, { key: "gateway_paradisepags_enabled", value: "true" }, { key: "gateway_atenaspay_enabled", value: "true" }]))
      .toEqual({ active: "amplopay", enabled: { amplopay: false, sigilopay: false, cashinpay: false } });
  });
  it("routes identifiers by prefix", () => {
    expect(gatewayForIdentifier("amplo-x")).toBe("amplopay");
    expect(gatewayForIdentifier("cashin-x")).toBe("cashinpay");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
    expect(gatewayForIdentifier("paradise-x")).toBeNull();
    expect(gatewayForIdentifier("atenas-x")).toBeNull();
  });
});
