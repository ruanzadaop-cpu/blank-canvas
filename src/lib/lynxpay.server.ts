import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://www.lynxpayments.com.br/v1";

// A LynxPay responde em português; o restante do site usa os status em inglês.
const STATUS: Record<string, string> = { pendente: "PENDING", pago: "PAID", expirado: "EXPIRED", recusado: "FAILED", reembolsado: "REFUNDED" };

export function normalizeLynxStatus(status: string | undefined): string {
  const value = (status ?? "pendente").toLowerCase();
  return STATUS[value] ?? value.toUpperCase();
}

function headers() {
  const key = process.env["LYNXPAY_PRIVATE_KEY"];
  if (!key) throw new Error("Chave da LynxPayments não configurada.");
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" };
}

/** Cria uma cobrança PIX real na LynxPayments (POST /pix). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/pix`, {
    method: "POST",
    headers: headers(),
    // Só o nome é enviado: e-mail e CPF são opcionais na LynxPayments.
    body: JSON.stringify({ amount: input.amount, description: "Depósito", external_ref: input.identifier.slice(0, 100), payer: { name: input.client.name } }),
  });
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; data?: { order_id?: string; pix_code?: string; status?: string }; error?: unknown }
    | null;
  const code = payload?.data?.pix_code;
  const orderId = payload?.data?.order_id;
  if (!response.ok || !code || !orderId) {
    console.error(`LynxPay create charge failed status=${response.status} amount=${input.amount} message=${String(typeof payload?.error === "string" ? payload.error : JSON.stringify(payload?.error ?? "sem mensagem")).slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId: orderId, status: normalizeLynxStatus(payload?.data?.status), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /pix/{order_id}). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(`${API_BASE}/pix/${encodeURIComponent(transactionId)}`, { headers: headers() });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as { data?: { status?: string; paid_at?: string | null } } | null;
  const status = payload?.data?.status;
  if (!status) return null;
  return { status: normalizeLynxStatus(status), payedAt: payload?.data?.paid_at ?? null };
}
