import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, resolveGatewaySettings } from "./payment-gateway.server";
describe("gateway settings", () => {
  it("defaults to ParadisePags selected but disabled until validated", () => {
    expect(resolveGatewaySettings([])).toEqual({ active: "paradisepags", enabled: { paradisepags: false, sigilopay: false } });
  });
  it("ignores the removed Atenas Pay settings", () => {
    expect(resolveGatewaySettings([{ key: "gateway_active", value: "atenaspay" }, { key: "gateway_atenaspay_enabled", value: "true" }]))
      .toEqual({ active: "paradisepags", enabled: { paradisepags: false, sigilopay: false } });
  });
  it("routes identifiers by prefix", () => {
    expect(gatewayForIdentifier("paradise-x")).toBe("paradisepags");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
    expect(gatewayForIdentifier("atenas-x")).toBeNull();
  });
});
