import { describe, expect, it } from "vitest";
import { parseWebhook, validWebhookToken } from "./pix-webhook.server";
describe("SigiloPay payment webhook", () => {
  it("accepts the documented nested transaction identifier", () => {
    expect(parseWebhook({ event: "TRANSACTION_PAID", token: "test-only", transaction: { id: "tx-123", identifier: "crypto-attempt", status: "COMPLETED" } }))
      .toEqual({ transactionId: "tx-123", identifier: "crypto-attempt", token: "test-only" });
  });
  it("preserves legacy flat notifications", () => {
    expect(parseWebhook({ transactionId: "tx-old", identifier: "crypto-old", webhookToken: "test-only" }).transactionId).toBe("tx-old");
  });
  it("rejects a missing or invalid token before writing payment status", () => {
    expect(validWebhookToken("test-only", undefined)).toBe(false);
    expect(validWebhookToken(null, "test-only")).toBe(false);
    expect(validWebhookToken("test-only", "wrong")).toBe(false);
    expect(validWebhookToken("test-only", "test-only")).toBe(true);
  });
});