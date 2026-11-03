import type { PixChargeView } from "./pix-types";

// Real payments require a subsequent, explicit authorization from the owner.
// Deliberately not controlled by browser input or an existing provider API key.
export function livePaymentsAuthorized(): boolean {
  return false;
}

export function createSimulatedCharge(amountCents: number): PixChargeView {
  const chargeId = `sim-${crypto.randomUUID()}`;
  return {
    chargeId,
    amountCents,
    // Not a BR Code: no Pix key, recipient or payable financial instruction.
    pixCode: `SIMULACAO SEM VALOR FINANCEIRO | ${chargeId} | ${(amountCents / 100).toFixed(2)} BRL`,
    status: "PENDING",
  };
}

export function simulationStatus(): { status: "PENDING" } {
  // Never misrepresent a simulation as an actual payment confirmation.
  return { status: "PENDING" };
}

export function assertLivePaymentsAuthorized(): void {
  if (!livePaymentsAuthorized()) throw new Error("Pagamentos reais ainda não autorizados.");
}