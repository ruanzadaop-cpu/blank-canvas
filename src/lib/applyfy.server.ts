import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://app.applyfy.com.br/api/v1";
// Fixed integration URL: provider reuses this registration for every identifier.
// Never derive it from preview hosts, incoming headers, or transaction IDs.
export const APPLYFY_CALLBACK_URL = "https://bcryptocoin.com/api/public/applyfy-webhook";

export type ApplyfyClient = {
  name: string;
  email: string;
  phone: string;
  document: string;
};

export type ApplyfyCreateResult = {
  transactionId: string;
  status: string;
  pixCode: string;
  webhookToken: string | null;
};

function credentials() {
  const publicKey = process.env["APPLYFY_PUBLIC_KEY"];
  const secretKey = process.env["APPLYFY_SECRET_KEY"];
  if (!publicKey || !secretKey) throw new Error("Credenciais da Applyfy não configuradas.");
  return {
    "x-public-key": publicKey,
    "x-secret-key": secretKey,
    "Content-Type": "application/json",
    Accept: "application/json",
  } satisfies Record<string, string>;
}

/** Cria uma cobrança PIX real na Applyfy (POST /gateway/pix/receive). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: ApplyfyClient;
}): Promise<ApplyfyCreateResult> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/gateway/pix/receive`, {
    method: "POST",
    headers: credentials(),
    body: JSON.stringify({
      identifier: input.identifier,
      amount: input.amount,
      client: input.client,
      callbackUrl: APPLYFY_CALLBACK_URL,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        transactionId?: string;
        status?: string;
        webhookToken?: string;
        pix?: { code?: string };
        message?: string;
      }
    | null;

  if (!response.ok || !payload?.transactionId || !payload?.pix?.code) {
    console.error("Applyfy create charge failed", response.status);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }

  return {
    transactionId: payload.transactionId,
    status: payload.status ?? "PENDING",
    pixCode: payload.pix.code,
    webhookToken: payload.webhookToken ?? null,
  };
}

/** Consulta o status real da transação (GET /gateway/transactions?id=...). */
export async function fetchTransactionStatus(
  transactionId: string,
): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(
    `${API_BASE}/gateway/transactions?id=${encodeURIComponent(transactionId)}`,
    { headers: credentials() },
  );
  if (!response.ok) {
    console.error("Applyfy status query failed", response.status);
    return null;
  }
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; payedAt?: string | null }
    | null;
  if (!payload?.status) return null;
  return { status: payload.status, payedAt: payload.payedAt ?? null };
}

export function isPaidStatus(status: string): boolean {
  return ["PAID", "PAYED", "COMPLETED", "APPROVED", "CONFIRMED"].includes(status.toUpperCase());
}
