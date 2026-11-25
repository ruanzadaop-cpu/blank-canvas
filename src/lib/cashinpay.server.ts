import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://api.cashinpaybr.com/api/v1";

function headers() {
  const key = process.env["CASHIN_PAY_API_KEY"];
  if (!key) throw new Error("Chave da Cashin Pay não configurada.");
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" };
}

/** Cria uma cobrança PIX real na Cashin Pay (POST /transactions). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/transactions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ amount: input.amount, transaction_id: input.identifier, customer: input.client }),
  });
  const payload = (await response.json().catch(() => null)) as
    | { data?: { id?: string; status?: string; pix?: { qrcode?: string; copy_paste?: string } }; message?: string; error?: unknown }
    | null;
  const code = payload?.data?.pix?.copy_paste ?? payload?.data?.pix?.qrcode;
  if (!response.ok || !code) {
    console.error(`CashinPay create charge failed status=${response.status} amount=${input.amount} message=${String(payload?.message ?? JSON.stringify(payload?.error ?? "sem mensagem")).slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId: payload?.data?.id ?? input.identifier, status: (payload?.data?.status ?? "pending").toUpperCase(), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /transactions/{id}). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(`${API_BASE}/transactions/${encodeURIComponent(transactionId)}`, { headers: headers() });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as { data?: { status?: string; paid_at?: string | null }; status?: string } | null;
  const status = payload?.data?.status ?? payload?.status;
  if (!status) return null;
  return { status: status.toUpperCase(), payedAt: payload?.data?.paid_at ?? null };
}
