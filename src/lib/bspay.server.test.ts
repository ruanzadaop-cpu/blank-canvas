import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createPixCharge, fetchTransactionStatus, normalizeBspayStatus, resetBspayToken } from "./bspay.server";

beforeAll(() => { process.env["BSPAY_PUBLIC_KEY"] = "pub"; process.env["BSPAY_PRIVATE_KEY"] = "priv"; });
beforeEach(() => resetBspayToken());
afterEach(() => vi.unstubAllGlobals());
const client = { name: "Ana Souza", email: "x@x.local", phone: "11999990000", document: "52998224725" };
const token = () => Response.json({ access_token: "tok", expires_in: 3600 });

describe("BSPay", () => {
  it("only treats confirmed or completed as paid", () => {
    expect(normalizeBspayStatus("confirmed")).toBe("PAID");
    expect(normalizeBspayStatus("completed")).toBe("PAID");
    expect(normalizeBspayStatus("pending")).toBe("PENDING");
    expect(normalizeBspayStatus("refunded")).toBe("REFUNDED");
    expect(normalizeBspayStatus("failed")).toBe("FAILED");
    expect(normalizeBspayStatus(undefined)).toBe("PENDING");
  });

  it("authenticates with both keys, then creates a Pix in reais and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/oauth/token") ? token()
      : Response.json({ success: true, data: { transaction_id: "tx-1", payment_info: { qrcode: "000201pix" }, status: "pending" } }));
    vi.stubGlobal("fetch", fetchMock);
    const charge = await createPixCharge({ identifier: "bspay-abc", amount: 90, client });
    expect(charge).toEqual({ transactionId: "tx-1", status: "PENDING", pixCode: "000201pix", webhookToken: null });
    const [authUrl, authInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(authUrl).toBe("https://api.bspay.co/v2/oauth/token");
    expect((authInit.headers as Record<string, string>)["Authorization"]).toBe(`Basic ${btoa("pub:priv")}`);
    const [url, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.bspay.co/v2/transactions/cashin");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok");
    expect(JSON.parse(String(init.body))).toEqual({ amount: 90, currency: "BRL", external_id: "bspay-abc", payer: { name: "Ana Souza" }, description: "Depósito", postback_url: "https://bcryptocoin.com/api/public/bspay-webhook" });
  });

  it("hides the provider error and never resends a refused charge", async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/oauth/token") ? token()
      : Response.json({ success: false, error: { code: "EXCEEDS_MAX_LIMIT", message: "The amount exceeds the maximum allowed." } }, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "bspay-abc", amount: 999999, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/transactions/cashin"))).toHaveLength(1);
  });

  it("reads a confirmed payment and its Brasília date", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/oauth/token") ? token()
      : Response.json({ success: true, data: { items: [{ source: "cashin", transaction_id: "tx-1", status: "confirmed", confirmed_at: "2026-12-08 12:02:11" }] } })));
    expect(await fetchTransactionStatus("tx-1")).toEqual({ status: "PAID", payedAt: "2026-12-08T15:02:11.000Z" });
  });

  it("does not confirm a payment from another transaction", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/oauth/token") ? token()
      : Response.json({ success: true, data: { items: [{ source: "cashin", transaction_id: "other", status: "confirmed" }] } })));
    expect(await fetchTransactionStatus("tx-1")).toBeNull();
  });
});
