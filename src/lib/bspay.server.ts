import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://api.bspay.co/v2";
// Endereço fixo de aviso de pagamento: nunca derivado do host da requisição.
export const BSPAY_CALLBACK_URL = "https://bcryptocoin.com/api/public/bspay-webhook";

const STATUS: Record<string, string> = { pending: "PENDING", confirmed: "PAID", completed: "PAID", paid: "PAID" };

export function normalizeBspayStatus(status: string | undefined): string {
  const value = (status ?? "pending").toLowerCase();
  return STATUS[value] ?? value.toUpperCase();
}

// O token de acesso vale 1 hora; é reaproveitado enquanto esta instância estiver viva.
let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(forceNew = false): Promise<string> {
  if (!forceNew && cached && cached.expiresAt > Date.now()) return cached.token;
  const publicKey = process.env["BSPAY_PUBLIC_KEY"];
  const privateKey = process.env["BSPAY_PRIVATE_KEY"];
  if (!publicKey || !privateKey) throw new Error("Credenciais da BSPay não configuradas.");
  const response = await fetch(`${API_BASE}/oauth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${publicKey}:${privateKey}`)}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials" }),
  });
  const payload = (await response.json().catch(() => null)) as { access_token?: string; expires_in?: number; data?: { access_token?: string; expires_in?: number } } | null;
  const token = payload?.access_token ?? payload?.data?.access_token;
  if (!response.ok || !token) {
    cached = null;
    console.error(`BSPay token failed status=${response.status}`);
    throw new Error("Não foi possível autenticar na BSPay.");
  }
  const ttl = Number(payload?.expires_in ?? payload?.data?.expires_in ?? 3600);
  cached = { token, expiresAt: Date.now() + Math.max(60, (Number.isFinite(ttl) ? ttl : 3600) - 120) * 1000 };
  return token;
}

/** Chamada autenticada com o token de acesso atual. */
async function call(path: string, body: unknown): Promise<Response> {
  const send = async (token: string) => fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  return send(await accessToken());
}

type ErrorBody = { code?: string; message?: string } | string | undefined;
function describe(error: ErrorBody): string {
  return String(typeof error === "string" ? error : `${error?.code ?? "sem código"} ${error?.message ?? ""}`).slice(0, 200);
}

/** Cria uma cobrança PIX real na BSPay (POST /transactions/cashin). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  // Uma cobrança nunca é reenviada automaticamente: a BSPay não deduplica external_id.
  const response = await call("/transactions/cashin", {
    amount: input.amount,
    currency: "BRL",
    external_id: input.identifier.slice(0, 150),
    payer: { name: input.client.name },
    description: "Depósito",
    postback_url: BSPAY_CALLBACK_URL,
  });
  if (response.status === 401) cached = null;
  const payload = (await response.json().catch(() => null)) as
    | { data?: { transaction_id?: string; status?: string; payment_info?: { qrcode?: string } }; error?: ErrorBody }
    | null;
  const code = payload?.data?.payment_info?.qrcode;
  const transactionId = payload?.data?.transaction_id;
  if (!response.ok || !code || !transactionId) {
    console.error(`BSPay create charge failed status=${response.status} amount=${input.amount} message=${describe(payload?.error)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId, status: normalizeBspayStatus(payload?.data?.status), pixCode: code, webhookToken: null };
}

/** Consulta o status real no extrato da conta (POST /account/transactions/list). */
export async function fetchTransactionStatus(transactionId: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const query = { transaction_id: transactionId, page: 1, page_size: 5 };
  let response = await call("/account/transactions/list", query);
  if (response.status === 401) {
    // Consulta é somente leitura, então pode ser repetida com um token novo.
    await accessToken(true);
    response = await call("/account/transactions/list", query);
  }
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as
    | { data?: { items?: { transaction_id?: string; source?: string; status?: string; confirmed_at?: string | null }[] } }
    | null;
  const item = (payload?.data?.items ?? []).find((i) => i.transaction_id === transactionId && (i.source ?? "cashin") === "cashin");
  if (!item?.status) return null;
  // confirmed_at vem em horário de Brasília (UTC-3), sem fuso.
  const at = item.confirmed_at ? new Date(`${item.confirmed_at.replace(" ", "T")}-03:00`) : null;
  return { status: normalizeBspayStatus(item.status), payedAt: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null };
}

/** Só para testes: descarta o token guardado. */
export function resetBspayToken() { cached = null; }
