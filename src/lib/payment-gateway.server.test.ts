import { describe, expect, it } from "vitest";
import { gatewayForIdentifier, resolveGatewaySettings } from "./payment-gateway.server";
describe("gateway settings", () => {
  it("defaults to Atenas Pay selected but disabled until tested", () => {
    expect(resolveGatewaySettings([])).toEqual({ active: "atenaspay", enabled: { atenaspay: false, sigilopay: false } });
  });
  it("routes atenas identifiers to Atenas Pay", () => {
    expect(gatewayForIdentifier("atenas-x")).toBe("atenaspay");
    expect(gatewayForIdentifier("crypto-x")).toBe("sigilopay");
  });
});
