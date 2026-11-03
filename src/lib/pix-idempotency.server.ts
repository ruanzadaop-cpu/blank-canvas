import type { PixChargeView } from "./pix-types";

export type CheckoutReservation = { payload_fingerprint: string; charge_id: string | null };
export type CheckoutRepository = {
  reserve: (id: string, fingerprint: string) => Promise<boolean>;
  read: (id: string) => Promise<CheckoutReservation | null>;
  result: (chargeId: string) => Promise<PixChargeView | null>;
  complete: (id: string, chargeId: string) => Promise<void>;
};

export async function runCheckoutOnce(
  repository: CheckoutRepository,
  requestId: string,
  fingerprint: string,
  create: () => Promise<PixChargeView>,
): Promise<PixChargeView> {
  if (!await repository.reserve(requestId, fingerprint)) {
    const reservation = await repository.read(requestId);
    if (!reservation || reservation.payload_fingerprint !== fingerprint) throw new Error("Dados da tentativa de pagamento inválidos.");
    if (reservation.charge_id) {
      const existing = await repository.result(reservation.charge_id);
      if (existing) return existing;
    }
    // Do not retry a timed-out request: the provider might already have created it.
    throw new Error("Pagamento em processamento. Aguarde e tente novamente.");
  }
  const result = await create();
  await repository.complete(requestId, result.chargeId);
  return result;
}

export async function checkoutFingerprint(data: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}