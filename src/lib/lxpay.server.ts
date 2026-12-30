import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";

const API_BASE = "https://api.lxpayoficial.online/api/v1";
// Endereço fixo de aviso de pagamento: nunca derivado do host da requisição.
export const LXPAY_CALLBACK_URL = "https://bcryptocoin.com/api/public/lxpay-webhook";

// Status da LXPay: pending | processing | paid | failed | cancelled | refunded.
// Somente paid significa que o cliente pagou; processing ainda aguarda confirmação.
export function normalizeLxpayStatus(status: string | undefined): string {
  const value = (status ?? "pending").toUpperCase();
  return value === "PROCESSING" ? "PENDING" : value;
}

function headers() {
  const publicKey = process.env["LXPAY_PUBLIC_KEY"];
  const secretKey = process.env["LXPAY_SECRET_KEY"];
  if (!publicKey || !secretKey) throw new Error("Chaves da LXPay não configuradas.");
  // HTTP Basic: usuário = chave pública, senha = chave privada.
  return { Authorization: `Basic ${btoa(`${publicKey}:${secretKey}`)}`, "Content-Type": "application/json", Accept: "application/json" } satisfies Record<string, string>;
}

type TransactionResponse = {
  id?: string;
  status?: string;
  paidAt?: string | null;
  pixCopyPaste?: string | null;
  errorCode?: string;
  message?: string;
  requestId?: string;
};

/** Cria uma cobrança PIX real na LXPay (POST /transactions). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/transactions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      // Valores em centavos inteiros.
      amount: Math.round(input.amount * 100),
      currency: "BRL",
      method: "pix",
      description: "Depósito",
      // A mesma chave nunca gera duas cobranças na LXPay.
      idempotencyKey: input.identifier.slice(0, 100),
      webhookUrl: LXPAY_CALLBACK_URL,
      // Só o nome é enviado: a LXPay pede para nunca mandar CPF que não seja do pagador.
      customer: { name: input.client.name },
    }),
  });
  const payload = (await response.json().catch(() => null)) as TransactionResponse | null;
  const transactionId = payload?.id;
  const code = payload?.pixCopyPaste;
  if (!response.ok || !transactionId || !code) {
    // Nunca reenvia: uma tentativa incerta não pode virar duas cobranças.
    console.error(`LXPay create charge failed status=${response.status} amount=${input.amount} code=${String(payload?.errorCode ?? "").slice(0, 80)} request=${String(payload?.requestId ?? "").slice(0, 60)} message=${String(payload?.message ?? "sem mensagem").slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId, status: normalizeLxpayStatus(payload?.status), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /transactions/{id}). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(`${API_BASE}/transactions/${encodeURIComponent(transactionId)}`, { headers: headers() });
  if (!response.ok) {
    console.error("LXPay status query failed", response.status);
    return null;
  }
  const payload = (await response.json().catch(() => null)) as TransactionResponse | null;
  if (!payload?.status) return null;
  return { status: normalizeLxpayStatus(payload.status), payedAt: payload.paidAt ?? null };
}
