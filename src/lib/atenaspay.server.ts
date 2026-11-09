// Atenas Pay integration (docs: https://atenaspay.com.br/docs).
// Auth: header x-api-key. Amounts in reais. external_id is idempotent.
const API_BASE = "https://atenaspay.com.br";

function headers() {
  const key = process.env["ATENASPAY_API_KEY"];
  if (!key) throw new Error("Chave da Atenas Pay não configurada.");
  return { "x-api-key": key, "Content-Type": "application/json", Accept: "application/json", "User-Agent": "bcrypto-checkout/1.0" };
}

export function atenasPayConfigured(): boolean {
  return Boolean(process.env["ATENASPAY_API_KEY"]);
}

export async function createAtenasPixCharge(input: {
  externalId: string;
  amount: number;
  description: string;
}): Promise<{ transactionId: string; status: string; pixCode: string }> {
  const response = await fetch(`${API_BASE}/api/pix/create`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ amount: input.amount, description: input.description, external_id: input.externalId }),
  });
  const payload = (await response.json().catch(() => null)) as
    | { error?: string; transaction?: { id?: string; status?: string; pix_copia_cola?: string } }
    | null;
  const tx = payload?.transaction;
  if (!response.ok || !tx?.id || !tx.pix_copia_cola) {
    const code = (payload as { code?: string } | null)?.code ?? "";
    console.error(`Atenas Pay create charge failed status=${response.status} code=${code} amount=${input.amount} message=${String(payload?.error ?? "sem mensagem").slice(0, 200)}`);
    throw new Error("Não foi possível gerar a cobrança PIX. Tente novamente mais tarde.");
  }
  return { transactionId: tx.id, status: tx.status ?? "pending", pixCode: tx.pix_copia_cola };
}

export async function fetchAtenasStatus(id: string): Promise<{ status: string; payedAt: string | null } | null> {
  if (!atenasPayConfigured()) return null;
  const response = await fetch(`${API_BASE}/api/pix/${encodeURIComponent(id)}`, { headers: headers() });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; paid_at?: string | null; transaction?: { status?: string; paid_at?: string | null } }
    | null;
  const status = payload?.transaction?.status ?? payload?.status;
  if (!status) return null;
  return { status, payedAt: payload?.transaction?.paid_at ?? payload?.paid_at ?? null };
}
