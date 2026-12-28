import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APPLYFY_CALLBACK_URL, createPixCharge, fetchTransactionStatus } from "./applyfy.server";

const CLIENT = { name: "Maria", email: "maria@example.com", phone: "11999999999", document: "12345678909" };

describe("Applyfy", () => {
  beforeEach(() => {
    process.env["APPLYFY_PUBLIC_KEY"] = "pub-test";
    process.env["APPLYFY_SECRET_KEY"] = "sec-test";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env["APPLYFY_PUBLIC_KEY"];
    delete process.env["APPLYFY_SECRET_KEY"];
  });

  it("creates a Pix in reais with both keys and returns the copy-and-paste code", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ transactionId: "tx1", status: "OK", webhookToken: "tok", pix: { code: "000201PIX" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createPixCharge({ identifier: "applyfy-1", amount: 90, client: CLIENT });
    expect(result).toEqual({ transactionId: "tx1", status: "OK", pixCode: "000201PIX", webhookToken: "tok" });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://app.applyfy.com.br/api/v1/gateway/pix/receive");
    const headers = init?.headers as Record<string, string>;
    expect(headers["x-public-key"]).toBe("pub-test");
    expect(headers["x-secret-key"]).toBe("sec-test");
    expect(JSON.parse(String(init?.body))).toEqual({ identifier: "applyfy-1", amount: 90, client: CLIENT, callbackUrl: APPLYFY_CALLBACK_URL });
  });

  it("hides the provider error and never returns a charge without a Pix code", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: "erro interno do provedor" }, { status: 400 })));
    await expect(createPixCharge({ identifier: "applyfy-2", amount: 90, client: CLIENT }))
      .rejects.toThrow("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  });

  it("refuses to create a charge without the keys", async () => {
    delete process.env["APPLYFY_SECRET_KEY"];
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(createPixCharge({ identifier: "applyfy-3", amount: 90, client: CLIENT })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the paid status and date of a transaction", async () => {
    const fetchMock = vi.fn(async (_url: string) => Response.json({ status: "COMPLETED", payedAt: "2026-12-28T19:01:25.353Z" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchTransactionStatus("tx 1")).toEqual({ status: "COMPLETED", payedAt: "2026-12-28T19:01:25.353Z" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://app.applyfy.com.br/api/v1/gateway/transactions?id=tx%201");
  });
});
