import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";

const API_BASE = "https://api.masterfypagamentos.com/v1";
// Endereço fixo de aviso de pagamento: nunca derivado do host da requisição.
export const MASTERFY_CALLBACK_URL = "https://bcryptocoin.com/api/public/masterfy-webhook";

// Status da MasterFy: PENDING | PROCESSING | PAID | REFUSED | REFUNDED | MED | CHARGEDBACK.
// Somente PAID significa que o cliente pagou; PROCESSING ainda aguarda confirmação.
export function normalizeMasterfyStatus(status: string | undefined): string {
  const value = (status ?? "PENDING").toUpperCase();
  return value === "PROCESSING" ? "PENDING" : value;
}

function headers() {
  const key = process.env["MASTERFY_PRIVATE_KEY"];
  if (!key) throw new Error("Chave da Masterfy não configurada.");
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" } satisfies Record<string, string>;
}

type PaymentResponse = {
  id?: string;
  status?: string;
  paidAt?: string | null;
  data?: { copypaste?: string | null } | null;
  message?: string;
  code?: string;
};

/** Cria uma cobrança PIX real na MasterFy (POST /payment). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  // Valores em centavos inteiros.
  const cents = Math.round(input.amount * 100);
  const response = await fetch(`${API_BASE}/payment`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      amount: cents,
      currency: "BRL",
      method: "PIX",
      description: "Depósito",
      externalRef: input.identifier.slice(0, 100),
      notificationUrl: MASTERFY_CALLBACK_URL,
      payer: {
        name: input.client.name,
        taxId: input.client.document,
        email: input.client.email,
        phone: `+55${input.client.phone}`,
      },
      items: [{ quantity: 1, name: "Depósito", price: cents, type: "DIGITAL" }],
    }),
  });
  const payload = (await response.json().catch(() => null)) as PaymentResponse | null;
  const transactionId = payload?.id;
  const code = payload?.data?.copypaste;
  if (!response.ok || !transactionId || !code) {
    // Nunca reenvia: uma tentativa incerta não pode virar duas cobranças.
    console.error(`Masterfy create charge failed status=${response.status} amount=${input.amount} code=${String(payload?.code ?? "").slice(0, 80)} message=${String(payload?.message ?? "sem mensagem").slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId, status: normalizeMasterfyStatus(payload?.status), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /payment/{id}). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(`${API_BASE}/payment/${encodeURIComponent(transactionId)}`, { headers: headers() });
  if (!response.ok) {
    console.error("Masterfy status query failed", response.status);
    return null;
  }
  const payload = (await response.json().catch(() => null)) as PaymentResponse | null;
  if (!payload?.status) return null;
  return { status: normalizeMasterfyStatus(payload.status), payedAt: payload.paidAt ?? null };
}
