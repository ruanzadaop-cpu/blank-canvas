import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPixCharge, fetchTransactionStatus, normalizeLynxStatus } from "./lynxpay.server";

beforeAll(() => { process.env["LYNXPAY_PRIVATE_KEY"] = "lynx_live_test"; });
afterEach(() => vi.unstubAllGlobals());
const client = { name: "Ana Souza", email: "x@x.local", phone: "11999990000", document: "52998224725" };

describe("LynxPayments", () => {
  it("only treats 'pago' as paid", () => {
    expect(normalizeLynxStatus("pago")).toBe("PAID");
    expect(normalizeLynxStatus("pendente")).toBe("PENDING");
    expect(normalizeLynxStatus("expirado")).toBe("EXPIRED");
    expect(normalizeLynxStatus("recusado")).toBe("FAILED");
    expect(normalizeLynxStatus("reembolsado")).toBe("REFUNDED");
    expect(normalizeLynxStatus(undefined)).toBe("PENDING");
  });

  it("creates a Pix in reais with the private key and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true, data: { order_id: "order-1", amount: 90, pix_code: "000201pix", expires_at: "x" } }));
    vi.stubGlobal("fetch", fetchMock);
    const charge = await createPixCharge({ identifier: "lynx-abc", amount: 90, client });
    expect(charge).toEqual({ transactionId: "order-1", status: "PENDING", pixCode: "000201pix", webhookToken: null });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://www.lynxpayments.com.br/v1/pix");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer lynx_live_test");
    expect(JSON.parse(String(init.body))).toEqual({ amount: 90, description: "Depósito", external_ref: "lynx-abc", payer: { name: "Ana Souza" } });
  });

  it("hides the provider error when the charge is refused", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "Valor mínimo de R$ 5,00" }, { status: 422 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "lynx-abc", amount: 1, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  });

  it("reads a paid status and its date", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, data: { id: "order-1", status: "pago", paid_at: "2026-12-08T15:02:11Z" } })));
    expect(await fetchTransactionStatus("order-1")).toEqual({ status: "PAID", payedAt: "2026-12-08T15:02:11Z" });
  });
});
