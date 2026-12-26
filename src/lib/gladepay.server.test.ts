import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPixCharge, fetchTransactionStatus, normalizeGladeStatus } from "./gladepay.server";

beforeAll(() => { process.env["GLADEPAY_PRIVATE_KEY"] = "glade_private_test"; });
afterEach(() => vi.unstubAllGlobals());
const client = { name: "Ana Souza", email: "x@x.local", phone: "11999990000", document: "52998224725" };

describe("GladePay", () => {
  it("treats paid and settled as paid, and nothing else", () => {
    expect(normalizeGladeStatus("PAID")).toBe("PAID");
    expect(normalizeGladeStatus("SETTLED")).toBe("PAID");
    expect(normalizeGladeStatus("CREATED")).toBe("PENDING");
    expect(normalizeGladeStatus("EXPIRED")).toBe("EXPIRED");
    expect(normalizeGladeStatus("REFUNDED")).toBe("REFUNDED");
    expect(normalizeGladeStatus("PARTIALLY_REFUNDED")).toBe("PARTIALLY_REFUNDED");
    expect(normalizeGladeStatus(undefined)).toBe("PENDING");
  });

  it("creates a Pix in cents with the private key and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async () => Response.json({
      ok: true,
      txId: "internal-1",
      publicId: "GP3F9A2B1C4D",
      amountCents: 9000,
      status: "CREATED",
      qrCodeText: "000201pix",
      qrCodeUrl: "https://glade/qr.png",
    }));
    vi.stubGlobal("fetch", fetchMock);
    const charge = await createPixCharge({ identifier: "glade-abc", amount: 90, client });
    expect(charge).toEqual({ transactionId: "GP3F9A2B1C4D", status: "PENDING", pixCode: "000201pix", webhookToken: null });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://app.hubgladepay.com/v1/deposito");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer glade_private_test");
    expect(JSON.parse(String(init.body))).toEqual({
      amountCents: 9000,
      reference: "glade-abc",
      callbackUrl: "https://bcryptocoin.com/api/public/gladepay-webhook",
      description: "Depósito",
      customerName: "Ana Souza",
    });
  });

  it("hides the provider error when the charge is refused", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "Valor fora do ticket da conta." }, { status: 422 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "glade-abc", amount: 1, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  });

  it("never resends an ambiguous charge attempt", async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: "Não foi possível confirmar o pagamento agora." }, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(createPixCharge({ identifier: "glade-abc", amount: 90, client })).rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
    expect(fetchMock.mock.calls).toHaveLength(1);
  });

  it("reads a paid status and its date", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "GP3F9A2B1C4D", status: "PAID", updatedAt: "2026-12-08T15:02:11Z" })));
    expect(await fetchTransactionStatus("GP3F9A2B1C4D")).toEqual({ status: "PAID", payedAt: "2026-12-08T15:02:11Z" });
  });

  it("does not confirm a payment when the query fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await fetchTransactionStatus("GP3F9A2B1C4D")).toBeNull();
  });
});
