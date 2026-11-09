// ParadisePags integration. Auth: header X-API-Key. Amounts in cents.
const API_BASE = "https://multi.paradisepags.com/api/v1";
export const PARADISE_WEBHOOK_URL = "https://sigilopay-key-bridge.lovable.app/api/public/paradisepags-webhook";

function headers() {
  const key = process.env["PARADISEPAGS_API_KEY"];
  if (!key) throw new Error("Chave da ParadisePags não configurada.");
  return { "X-API-Key": key, "Content-Type": "application/json", Accept: "application/json" };
}

export function paradiseConfigured(): boolean {
  return Boolean(process.env["PARADISEPAGS_API_KEY"]);
}

export async function createParadisePixCharge(input: {
  reference: string;
  amountCents: number;
  description: string;
  customer: { name: string; email: string; phone: string; document: string };
}): Promise<{ transactionId: string; status: string; pixCode: string }> {
  const response = await fetch(`${API_BASE}/transaction.php`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      amount: input.amountCents,
      productHash: process.env["PARADISEPAGS_PRODUCT_HASH"],
      description: input.description,
      reference: input.reference,
      customer: input.customer,
      postback_url: PARADISE_WEBHOOK_URL,
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; transaction_id?: string | number; id?: string | number; qr_code?: string; message?: string; error?: string }
    | null;
  const id = payload?.transaction_id ?? payload?.id;
  if (!response.ok || !id || !payload?.qr_code) {
    console.error(`ParadisePags create charge failed status=${response.status} amountCents=${input.amountCents} message=${String(payload?.message ?? payload?.error ?? "sem mensagem").slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId: String(id), status: "pending", pixCode: payload.qr_code };
}

export async function fetchParadiseStatus(id: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!paradiseConfigured()) return null;
  const response = await fetch(`${API_BASE}/query.php?action=get_transaction&id=${encodeURIComponent(id)}`, { headers: headers() });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; paid_at?: string | null; updated_at?: string | null; data?: { status?: string; paid_at?: string | null } }
    | null;
  const status = payload?.data?.status ?? payload?.status;
  if (!status) return null;
  return { status, payedAt: payload?.data?.paid_at ?? payload?.paid_at ?? null };
}
