import { beforeAll, describe, expect, it } from "vitest";
import { offlineGatewaySettings } from "./payment-gateway.server";
import { readOfflineChargeId, runOfflineCheckoutOnce, signOfflineChargeId } from "./pix-offline.server";

beforeAll(() => { process.env["ADMIN_SESSION_SECRET"] = "test-secret-for-offline-pix"; });

describe("Pix without database", () => {
  it("uses only SigiloPay, enabled, when the database is unavailable", () => {
    const settings = offlineGatewaySettings();
    expect(settings.active).toBe("sigilopay");
    expect(settings.enabled).toEqual({ sigilopay: true, cashinpay: false, ironpay: false, lynxpay: false, bspay: false, gladepay: false, applyfy: false, masterfy: false, lxpay: false });
    expect(settings.offline).toBe(true);
  });

  it("reads back a SigiloPay transaction from a signed charge id", () => {
    const id = signOfflineChargeId("sigilopay", "sigilo-transaction");
    expect(readOfflineChargeId(id)).toEqual({ gateway: "sigilopay", transactionId: "sigilo-transaction" });
  });

  it("reads back the gateway and transaction from a signed charge id", () => {
    const id = signOfflineChargeId("ironpay", "abc123");
    expect(readOfflineChargeId(id)).toEqual({ gateway: "ironpay", transactionId: "abc123" });
  });

  it("rejects a tampered charge id", () => {
    const id = signOfflineChargeId("ironpay", "abc123");
    const forged = id.replace(Buffer.from("abc123").toString("base64url"), Buffer.from("other").toString("base64url"));
    expect(readOfflineChargeId(forged)).toBeNull();
  });

  it("creates only one charge for repeated submissions of the same attempt", async () => {
    let calls = 0;
    const create = async () => { calls++; return { chargeId: "x", amountCents: 9000, pixCode: "code", status: "PENDING" as const }; };
    await Promise.all([runOfflineCheckoutOnce("req-1", "fp", create), runOfflineCheckoutOnce("req-1", "fp", create)]);
    expect(calls).toBe(1);
  });
});
