import { describe, expect, it } from "vitest";
import { parseWebhook, resolveWebhookOutcome, validWebhookToken } from "./pix-webhook.server";
describe("SigiloPay payment webhook", () => {
  it("accepts the documented nested transaction identifier", () => {
    expect(parseWebhook({ event: "TRANSACTION_PAID", token: "test-only", transaction: { id: "tx-123", identifier: "crypto-attempt", status: "COMPLETED" } }))
      .toEqual({ transactionId: "tx-123", identifier: "crypto-attempt", token: "test-only", event: "TRANSACTION_PAID", status: "COMPLETED", payedAt: null });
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
  it("confirms a paid notification even when the provider status query is unavailable", () => {
    const now = () => new Date("2026-12-24T21:00:00.000Z");
    expect(resolveWebhookOutcome({ event: "TRANSACTION_PAID", status: "COMPLETED", payedAt: "2026-12-24T20:44:50.000Z" }, null, now))
      .toEqual({ status: "PAID", paidAt: "2026-12-24T20:44:50.000Z" });
    expect(resolveWebhookOutcome({ event: "TRANSACTION_PAID" }, null, now)).toEqual({ status: "PAID", paidAt: "2026-12-24T21:00:00.000Z" });
  });
  it("writes nothing for an unpaid notification that cannot be verified", () => {
    expect(resolveWebhookOutcome({ event: "TRANSACTION_CREATED", status: "PENDING" }, null)).toBeNull();
  });
  it("lets the provider's own answer override the notification", () => {
    expect(resolveWebhookOutcome({ event: "TRANSACTION_PAID", status: "COMPLETED" }, { status: "PENDING", payedAt: null }))
      .toEqual({ status: "PENDING", paidAt: null });
    expect(resolveWebhookOutcome({ status: "PENDING" }, { status: "COMPLETED", payedAt: "2026-12-24T20:44:50.000Z" }))
      .toEqual({ status: "PAID", paidAt: "2026-12-24T20:44:50.000Z" });
  });
});
