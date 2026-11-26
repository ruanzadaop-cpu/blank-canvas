import { assertLivePaymentsAuthorized, livePaymentsAuthorized } from "./payment-safety.server";
const API_BASE = "https://api.ironpayapp.com.br/api/public/v1";
// Fixed integration URL; never derived from request hosts or transaction IDs.
export const IRONPAY_CALLBACK_URL = "https://sigilopay-key-bridge.lovable.app/api/public/ironpay-webhook";

function token() {
  const t = process.env["IRON_PAY_TOKEN"];
  if (!t) throw new Error("Token da Iron Pay não configurado.");
  return t;
}
const url = (path: string) => `${API_BASE}${path}${path.includes("?") ? "&" : "?"}api_token=${encodeURIComponent(token())}`;

/** Cria uma cobrança PIX real na Iron Pay (POST /transactions, valor em centavos). */
export async function createPixCharge(input: {
  identifier: string;
  amount: number;
  client: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string; webhookToken: string | null }> {
  assertLivePaymentsAuthorized();
  const offerHash = process.env["IRON_PAY_OFFER_HASH"];
  const productHash = process.env["IRON_PAY_PRODUCT_HASH"] ?? offerHash;
  if (!offerHash) {
    console.error("IronPay create charge skipped: IRON_PAY_OFFER_HASH not configured");
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  const cents = Math.round(input.amount * 100);
  const response = await fetch(url("/transactions"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      amount: cents,
      offer_hash: offerHash,
      payment_method: "pix",
      installments: 1,
      customer: { name: input.client.name, email: input.client.email, phone_number: input.client.phone, document: input.client.document },
      cart: [{ product_hash: productHash, title: "Depósito Bcrypto", price: cents, quantity: 1, operation_type: 1, tangible: false }],
      transaction_origin: "api",
      tracking: { src: input.identifier },
      postback_url: IRONPAY_CALLBACK_URL,
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | { hash?: string; payment_status?: string; pix?: { pix_qr_code?: string | null }; message?: string; mesasge?: string; errors?: unknown }
    | null;
  const code = payload?.pix?.pix_qr_code;
  if (!response.ok || !payload?.hash || !code) {
    const msg = payload?.message ?? payload?.mesasge ?? JSON.stringify(payload?.errors ?? "sem mensagem");
    console.error(`IronPay create charge failed status=${response.status} amount=${cents} message=${String(msg).slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId: payload.hash, status: (payload.payment_status ?? "pending").toUpperCase(), pixCode: code, webhookToken: null };
}

/** Consulta o status real (GET /transactions/{hash}). */
export async function fetchTransactionStatus(hash: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!livePaymentsAuthorized()) return null;
  const response = await fetch(url(`/transactions/${encodeURIComponent(hash)}`), { headers: { Accept: "application/json" } });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as
    | { data?: { status?: string; payment_status?: string; paid_at?: string | null }; status?: string; payment_status?: string }
    | null;
  const status = payload?.data?.status ?? payload?.data?.payment_status ?? payload?.payment_status ?? (typeof payload?.status === "string" ? payload.status : undefined);
  if (!status) return null;
  return { status: status.toUpperCase(), payedAt: payload?.data?.paid_at ?? null };
}
