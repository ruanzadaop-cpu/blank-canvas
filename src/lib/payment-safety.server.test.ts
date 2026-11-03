import { afterEach, describe, expect, it } from "bun:test";
import { createSimulatedCharge, livePaymentsAuthorized, simulationStatus } from "./payment-safety.server";
import { createPixCharge, fetchTransactionStatus } from "./sigilopay.server";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

describe("Payment development safety", () => {
  it("keeps real financial transactions unauthorized", () => {
    expect(livePaymentsAuthorized()).toBe(false);
  });

  it("blocks real charge creation before any provider or webhook request", async () => {
    let requests = 0;
    globalThis.fetch = (() => { requests++; throw new Error("Unexpected external request"); }) as typeof fetch;
    await expect(createPixCharge({ identifier: "test", amount: 150, client: { name: "Test", email: "test@example.com", phone: "11999990000", document: "52998224725" } }))
      .rejects.toThrow("Pagamentos reais ainda não autorizados.");
    expect(requests).toBe(0);
  });

  it("uses a non-payable simulation instead of a real Pix BR Code", () => {
    const result = createSimulatedCharge(15000);
    expect(result.amountCents).toBe(15000);
    expect(result.chargeId.startsWith("sim-")).toBe(true);
    expect(result.pixCode.startsWith("000201")).toBe(false);
    expect(result.pixCode).toContain("SIMULACAO SEM VALOR FINANCEIRO");
    expect(result.status).toBe("PENDING");
  });

  it("does not query the provider repeatedly during simulations", async () => {
    let requests = 0;
    globalThis.fetch = (() => { requests++; throw new Error("Unexpected external request"); }) as typeof fetch;
    expect(await fetchTransactionStatus("test")).toBeNull();
    expect(requests).toBe(0);
  });

  it("never confirms a simulated payment as real", () => {
    expect(simulationStatus().status).toBe("PENDING");
  });
});