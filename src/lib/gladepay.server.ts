import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";

const API_BASE = "https://app.hubgladepay.com/v1";
// Endereço fixo de aviso de pagamento: nunca derivado do host da requisição.
export const GLADEPAY_CALLBACK_URL = "https://bcryptocoin.com/api/public/gladepay-webhook";

// Status de depósito Pix da GladePay: CREATED → PAID → SETTLED | EXPIRED | REFUNDED | PARTIALLY_REFUNDED.
// PAID e SETTLED significam que o cliente pagou; os demais, não.
const STATUS: Record<string, string> = {
  created: "PENDING",
  paid: "PAID",
  settled: "PAID",
  expired: "EXPIRED",
  refunded: "REFUNDED",
  partially_refunded: "PARTIALLY_REFUNDED",
};

export function normalizeGladeStatus(status: string | undefined): string {
  const value = (status ?? "created").toLowerCase();
  return STATUS[value] ?? value.toUpperCase();
}

function headers() {
  const key = process.env["GLADEPAY_PRIVATE_KEY"];
  if (!key) throw new Error("Chave da GladePay não configurada.");
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" } satisfies Record<string, string>;
}

// Toda resposta de erro da GladePay vem sempre no envelope { "error": "mensagem" }.
function describe(error: unknown): string {
  return String(typeof error === "string" ? error : JSON.stringify(error ?? "sem mensagem")).slice(0, 200);
}

type CreateResponse = {
  ok?: boolean;
  txId?: string;
  publicId?: string;
  status?: string;
  qrCodeText?: string | null;
  error?: string;
};

/** Cria uma cobrança PIX real na GladePay (POST /deposito). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/deposito`, {
    method: "POST",
    headers: headers(),
    // Valores em centavos inteiros; reference é a idempotência real da GladePay:
    // reenviar a mesma reference nunca duplica a cobrança.
    body: JSON.stringify({
      amountCents: Math.round(input.amount * 100),
      reference: input.identifier.slice(0, 100),
      callbackUrl: GLADEPAY_CALLBACK_URL,
      description: "Depósito",
      customerName: input.client.name,
    }),
  });
  const payload = (await response.json().catch(() => null)) as CreateResponse | null;
  // O publicId (prefixo GP) é o id que volta no aviso de pagamento, então é ele que se guarda.
  const transactionId = payload?.publicId ?? payload?.txId;
  const code = payload?.qrCodeText;
  if (!response.ok || !transactionId || !code) {
    // Um 202 ambíguo cai aqui e não é reenviado: a reference protege uma nova tentativa.
    console.error(`GladePay create charge failed status=${response.status} amount=${input.amount} message=${describe(payload?.error)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId, status: normalizeGladeStatus(payload?.status), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /transacoes/{id}, que aceita o publicId). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(`${API_BASE}/transacoes/${encodeURIComponent(transactionId)}`, { headers: headers() });
  if (!response.ok) {
    console.error("GladePay status query failed", response.status);
    return null;
  }
  const payload = (await response.json().catch(() => null)) as { status?: string; updatedAt?: string | null } | null;
  if (!payload?.status) return null;
  return { status: normalizeGladeStatus(payload.status), payedAt: payload.updatedAt ?? null };
}
