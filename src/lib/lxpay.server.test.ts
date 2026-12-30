import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPixCharge, fetchTransactionStatus, normalizeLxpayStatus } from "./lxpay.server";

beforeAll(() => { process.env["LXPAY_PUBLIC_KEY"] = "pk_live_test"; process.env["LXPAY_SECRET_KEY"] = "sk_live_test"; });
afterEach(() => vi.unstubAllGlobals());
const client = { name: "Ana Souza", email: "x@x.local", phone: "11999990000", document: "52998224725" };

describe("LXPay", () => {
  it("treats only paid as paid and keeps processing waiting", () => {
    expect(normalizeLxpayStatus("paid")).toBe("PAID");
    expect(normalizeLxpayStatus("processing")).toBe("PENDING");
    expect(normalizeLxpayStatus("pending")).toBe("PENDING");
    expect(normalizeLxpayStatus("failed")).toBe("FAILED");
    expect(normalizeLxpayStatus("cancelled")).toBe("CANCELLED");
    expect(normalizeLxpayStatus("refunded")).toBe("REFUNDED");
    expect(normalizeLxpayStatus(undefined)).toBe("PENDING");
  });

  it("creates a Pix in cents with both keys and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "0192f8c1", amount: 9000, method: "pix", status: "pending", pixCopyPaste: "000201pix" }));
    vi.stubGlobal("fetch", fetchMock);
    const charge = await createPixCharge({ identifier: "lxpay-abc", amount: 90, client });
    expect(charge).toEqual({ transactionId: "0192f8c1", status: "PENDING", pixCode: "000201pix", webhookToken: null });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.lxpayoficial.online/api/v1/transactions");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe(`Basic ${btoa("pk_live_test:sk_live_test")}`);
    expect(JSON.parse(String(init.body))).toEqual({
      amount: 9000,
      currency: "BRL",
      method: "pix",
      description: "Depósito",
      idempotencyKey: "lxpay-abc",
      webhookUrl: "https://bcryptocoin.com/api/public/lxpay-webhook",
      customer: { name: "Ana Souza" },
    });
  });

  it("hides the provider error and never retries when the charge is refused", async () => {
    const fetchMock = vi.fn(async () => Response.json({ success: false, errorCode: "ACQUIRER_ERROR", message: "banco recusou" }, { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "lxpay-abc", amount: 90, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reads a paid status and its date", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "0192f8c1", status: "paid", paidAt: "2026-12-30T15:02:11.000Z" })));
    expect(await fetchTransactionStatus("0192f8c1")).toEqual({ status: "PAID", payedAt: "2026-12-30T15:02:11.000Z" });
  });

  it("returns nothing when the status query fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ errorCode: "NOT_FOUND" }, { status: 404 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await fetchTransactionStatus("x")).toBeNull();
  });
});
