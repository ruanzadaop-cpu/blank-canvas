import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPixCharge, fetchTransactionStatus, normalizeMasterfyStatus } from "./masterfy.server";

beforeAll(() => { process.env["MASTERFY_PRIVATE_KEY"] = "masterfy_private_test"; });
afterEach(() => vi.unstubAllGlobals());
const client = { name: "Ana Souza", email: "x@x.local", phone: "11999990000", document: "52998224725" };

describe("Masterfy", () => {
  it("treats only PAID as paid and keeps PROCESSING waiting", () => {
    expect(normalizeMasterfyStatus("PAID")).toBe("PAID");
    expect(normalizeMasterfyStatus("PROCESSING")).toBe("PENDING");
    expect(normalizeMasterfyStatus("PENDING")).toBe("PENDING");
    expect(normalizeMasterfyStatus("REFUSED")).toBe("REFUSED");
    expect(normalizeMasterfyStatus("REFUNDED")).toBe("REFUNDED");
    expect(normalizeMasterfyStatus(undefined)).toBe("PENDING");
  });

  it("creates a Pix in cents with the private key and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "cm6p1x8k7", amount: 9000, method: "PIX", status: "PENDING", data: { method: "PIX", copypaste: "000201pix" } }));
    vi.stubGlobal("fetch", fetchMock);
    const charge = await createPixCharge({ identifier: "masterfy-abc", amount: 90, client });
    expect(charge).toEqual({ transactionId: "cm6p1x8k7", status: "PENDING", pixCode: "000201pix", webhookToken: null });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.masterfypagamentos.com/v1/payment");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer masterfy_private_test");
    expect(JSON.parse(String(init.body))).toEqual({
      amount: 9000,
      currency: "BRL",
      method: "PIX",
      description: "Depósito",
      externalRef: "masterfy-abc",
      notificationUrl: "https://bcryptocoin.com/api/public/masterfy-webhook",
      payer: { name: "Ana Souza", taxId: "52998224725", email: "x@x.local", phone: "+5511999990000" },
      items: [{ quantity: 1, name: "Depósito", price: 9000, type: "DIGITAL" }],
    });
  });

  it("hides the provider error and never resends a refused charge", async () => {
    const fetchMock = vi.fn(async () => Response.json({ message: "Amount is less than the minimum allowed", code: "payment.businessLogic.ticketMin" }, { status: 422 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "masterfy-abc", amount: 1, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
    expect(fetchMock.mock.calls).toHaveLength(1);
  });

  it("reads a paid status and its date", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "cm6p1x8k7", status: "PAID", paidAt: "2026-01-15T16:51:42.782Z" })));
    expect(await fetchTransactionStatus("cm6p1x8k7")).toEqual({ status: "PAID", payedAt: "2026-01-15T16:51:42.782Z" });
  });

  it("does not confirm a payment when the query fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await fetchTransactionStatus("cm6p1x8k7")).toBeNull();
  });
});
