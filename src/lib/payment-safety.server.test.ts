import { afterEach, describe, expect, it, vi } from "vitest";
import { livePaymentsAuthorized } from "./payment-safety.server";
import { createPixCharge, fetchTransactionStatus, SIGILOPAY_CALLBACK_URL } from "./sigilopay.server";
import { runCheckoutOnce, type CheckoutRepository, type CheckoutReservation } from "./pix-idempotency.server";
import type { PixChargeView } from "./pix-types";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const input = { identifier: "test", amount: 150, client: { name: "Test", email: "test@example.com", phone: "11999990000", document: "52998224725" } };
const result: PixChargeView = { chargeId: "test-charge", amountCents: 15000, pixCode: "TEST-ONLY-NOT-PAYABLE", status: "PENDING" };
function repository(): CheckoutRepository {
  const rows = new Map<string, CheckoutReservation>();
  return {
    reserve: async (id, fingerprint) => {
      if (rows.has(id)) return false;
      rows.set(id, { payload_fingerprint: fingerprint, charge_id: null }); return true;
    },
    read: async (id) => rows.get(id) ?? null,
    result: async () => result,
    complete: async (id, chargeId) => { const row = rows.get(id); if (row) row.charge_id = chargeId; },
  };
}
describe("Real Pix with safe mocked transport", () => {
  it("keeps real financial transactions authorized", () => {
    expect(livePaymentsAuthorized()).toBe(true);
  });
  it("reuses one persistent callback without any webhook registration requests", async () => {
    expect(SIGILOPAY_CALLBACK_URL).toBe("https://sigilopay-key-bridge.lovable.app/api/public/sigilopay-webhook");
    vi.stubEnv("SIGILOPAY_PUBLIC_KEY", "test-only"); vi.stubEnv("SIGILOPAY_SECRET_KEY", "test-only");
    const fetchMock = vi.fn(async () => Response.json({ transactionId: "test-id", pix: { code: "TEST-ONLY-NOT-PAYABLE" } }));
    vi.stubGlobal("fetch", fetchMock);
    await createPixCharge(input); await createPixCharge({ ...input, identifier: "another" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(call[0]).toBe("https://app.sigilopay.com.br/api/v1/gateway/pix/receive");
      expect(JSON.parse(String(call[1].body)).callbackUrl).toBe(SIGILOPAY_CALLBACK_URL);
      expect(JSON.parse(String(call[1].body)).amount).toBe(150);
    }
  });
  it("hides the provider's 20 webhook internal error without automatically retrying", async () => {
    vi.stubEnv("SIGILOPAY_PUBLIC_KEY", "test-only"); vi.stubEnv("SIGILOPAY_SECRET_KEY", "test-only");
    const fetchMock = vi.fn(async () => Response.json({ message: "Você pode criar no máximo 20 webhooks." }, { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(createPixCharge(input)).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("preserves remote paid status confirmation", async () => {
    vi.stubEnv("SIGILOPAY_PUBLIC_KEY", "test-only"); vi.stubEnv("SIGILOPAY_SECRET_KEY", "test-only");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "PAID", payedAt: "2026-11-03T22:30:00Z" })));
    expect(await fetchTransactionStatus("test-id")).toEqual({ status: "PAID", payedAt: "2026-11-03T22:30:00Z" });
  });
  it("creates just one charge across simultaneous requests", async () => {
    const repo = repository(); const create = vi.fn(async () => result);
    const attempts = await Promise.allSettled([runCheckoutOnce(repo, "same", "fingerprint", create), runCheckoutOnce(repo, "same", "fingerprint", create)]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(attempts.some((r) => r.status === "fulfilled")).toBe(true);
    expect(await runCheckoutOnce(repo, "same", "fingerprint", create)).toEqual(result);
    expect(create).toHaveBeenCalledTimes(1);
  });
  it("never retries an uncertain provider attempt", async () => {
    const repo = repository(); const create = vi.fn(async (): Promise<PixChargeView> => { throw new Error("timeout"); });
    await expect(runCheckoutOnce(repo, "same", "fingerprint", create)).rejects.toThrow("timeout");
    await expect(runCheckoutOnce(repo, "same", "fingerprint", create)).rejects.toThrow("Pagamento em processamento");
    expect(create).toHaveBeenCalledTimes(1);
  });
  it("rejects reuse of an attempt with different payment details", async () => {
    const repo = repository(); const create = vi.fn(async () => result);
    await runCheckoutOnce(repo, "same", "original", create);
    await expect(runCheckoutOnce(repo, "same", "different", create)).rejects.toThrow("Dados da tentativa");
    expect(create).toHaveBeenCalledTimes(1);
  });
});