import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://app.amplopay.com/api/v1";
// Fixed integration URL: provider reuses this registration for every identifier.
// Never derive it from preview hosts, incoming headers, or transaction IDs.
export const AMPLOPAY_CALLBACK_URL = "https://sigilopay-key-bridge.lovable.app/api/public/amplopay-webhook";

export type AmploPayClient = {
  name: string;
  email: string;
  phone: string;
  document: string;
};

export type AmploPayCreateResult = {
  transactionId: string;
  status: string;
  pixCode: string;
  webhookToken: string | null;
};

function credentials() {
  const publicKey = process.env["AMPLOPAY_PUBLIC_KEY"];
  const secretKey = process.env["AMPLOPAY_SECRET_KEY"];
  if (!publicKey || !secretKey) throw new Error("Credenciais da AmploPay não configuradas.");
  return {
    "x-public-key": publicKey,
    "x-secret-key": secretKey,
    "Content-Type": "application/json",
    Accept: "application/json",
  } satisfies Record<string, string>;
}

/** Cria uma cobrança PIX real na AmploPay (POST /gateway/pix/receive). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: AmploPayClient;
}): Promise<AmploPayCreateResult> {
  assertLivePaymentsAuthorized();
  const response = await fetch(`${API_BASE}/gateway/pix/receive`, {
    method: "POST",
    headers: credentials(),
    body: JSON.stringify({
      identifier: input.identifier,
      amount: input.amount,
      client: input.client,
      callbackUrl: AMPLOPAY_CALLBACK_URL,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        transactionId?: string;
        status?: string;
        webhookToken?: string;
        pix?: { code?: string };
        message?: string;
        errorCode?: string;
      }
    | null;

  if (!response.ok || !payload?.transactionId || !payload?.pix?.code) {
    console.error(`AmploPay create charge failed status=${response.status} code=${payload?.errorCode ?? "-"} amount=${input.amount} message=${String(payload?.message ?? "sem mensagem").trim().slice(0, 200)}`);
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
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; payedAt?: string | null }
    | null;
  if (!payload?.status) return null;
  return { status: payload.status, payedAt: payload.payedAt ?? null };
}

