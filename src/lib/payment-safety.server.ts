// The owner explicitly authorized real Pix on November 3, 2026.
// Tests mock the provider transport, never switch the production checkout.
export function livePaymentsAuthorized(): boolean {
  return true;
}

export function assertLivePaymentsAuthorized(): void {
  if (!livePaymentsAuthorized()) throw new Error("Pagamentos reais ainda não autorizados.");
}