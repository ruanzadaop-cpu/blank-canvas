import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { z } from "zod";

export type PendingRecord = {
  id: string;
  name: string;
  pixKey: string;
  pixKeyType: string;
  amountCents: number;
  paymentStatus: string;
  reviewStatus: string;
  createdAt: string;
  paidAt: string | null;
  transactionId: string | null;
  gateway: string;
  cpf: string | null;
};

async function assertAdmin(token?: string) {
  const { verifyAdminToken } = await import("./admin-token.server");
  if (verifyAdminToken(token)) return;
  const session = await useSession<{ authenticated?: boolean }>({
    password: process.env["ADMIN_SESSION_SECRET"]!,
    name: "crypto-admin",
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  });
  if (!session.data.authenticated) throw new Error("Unauthorized");
}

export const listPendingRecords = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().optional(), review: z.enum(["PENDENTE", "PAGO"]).default("PENDENTE") }).parse(d ?? {}))
  .handler(async ({ data: input }): Promise<{ items: PendingRecord[]; offline: boolean }> => {
  await assertAdmin(input.token);
  const { reconcilePendingCharges } = await import("./pix-reconcile.server");
  await reconcilePendingCharges().catch((e) => console.error("reconcile failed", e));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const query = supabaseAdmin
    .from("pix_charges")
    .select("id, identifier, transaction_id, customer_name, pix_key, pix_key_type, amount_cents, status, review_status, created_at, paid_at")
    .not("pix_key", "is", null);
  // PAGOS = confirmed by the gateway (status PAID) or manually processed; PENDENTES = neither.
  const { data, error } = await (input.review === "PAGO"
    ? query.or("status.eq.PAID,review_status.in.(PAGO,PROCESSADO)").order("paid_at", { ascending: false, nullsFirst: false }).limit(200)
    : query.neq("status", "PAID").eq("review_status", "PENDENTE").order("created_at", { ascending: false }).limit(200)).abortSignal(AbortSignal.timeout(4000));
  // Banco indisponível: o painel abre sem a lista; os depósitos ficam só na gateway.
  if (error) return { items: [], offline: true };
  return { offline: false, items: (data ?? []).map((r) => ({
    id: r.id,
    name: r.customer_name,
    pixKey: r.pix_key ?? "",
    pixKeyType: r.pix_key_type ?? "",
    amountCents: r.amount_cents,
    paymentStatus: r.status,
    reviewStatus: r.review_status,
    createdAt: r.created_at,
    paidAt: r.paid_at,
    transactionId: r.transaction_id,
    gateway: r.identifier.startsWith("amplo-") ? "AmploPay" : r.identifier.startsWith("lynx-") ? "LynxPayments" : r.identifier.startsWith("bspay-") ? "BSPay" : r.identifier.startsWith("cashin-") ? "Cashin Pay" : r.identifier.startsWith("iron-") ? "Iron Pay" : r.identifier.startsWith("paradise-") ? "ParadisePags" : r.identifier.startsWith("atenas-") ? "Atenas Pay" : "SigiloPay",
    cpf: r.pix_key_type === "CPF" ? r.pix_key : null,
  })) };
});

export const processPendingRecord = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("pix_charges").update({ review_status: "PAGO" }).eq("id", data.id);
    if (error) throw new Error("Falha ao processar");
    return { ok: true };
  });

export const deleteAllPendingRecords = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().optional() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("pix_charges").delete().eq("review_status", "PENDENTE").neq("status", "PAID").not("pix_key", "is", null);
    if (error) throw new Error("Falha ao apagar pendentes");
    return { ok: true };
  });
