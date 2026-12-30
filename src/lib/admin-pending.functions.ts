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
  // Listing is read-only: never reprocess stored charges or wait for provider calls.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const columns = "id, identifier, transaction_id, customer_name, pix_key, pix_key_type, amount_cents, status, review_status, created_at, paid_at";
  const base = () => supabaseAdmin.from("pix_charges").select(columns).not("pix_key", "is", null);
  // PAGOS = confirmed by the gateway (status PAID) or manually processed; PENDENTES = neither.
  // PAGOS reads every page so no confirmed payment is cut off by a row limit.
  const PAGE = 1000;
  let data: Awaited<ReturnType<typeof readPaid>>["data"] = [];
  let error: unknown = null;
  function readPaid(from: number) {
    return base().or("status.eq.PAID,review_status.in.(PAGO,PROCESSADO)")
      .order("paid_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(from, from + PAGE - 1).abortSignal(AbortSignal.timeout(4000));
  }
  if (input.review === "PAGO") {
    const all: NonNullable<typeof data> = [];
    for (let from = 0; ; from += PAGE) {
      const page = await readPaid(from);
      if (page.error) { error = page.error; break; }
      all.push(...(page.data ?? []));
      if ((page.data ?? []).length < PAGE) break;
    }
    data = all;
  } else {
    const pending = await base().neq("status", "PAID").eq("review_status", "PENDENTE").order("created_at", { ascending: false }).limit(200).abortSignal(AbortSignal.timeout(4000));
    data = pending.data; error = pending.error;
  }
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
    gateway: r.identifier.startsWith("amplo-") ? "AmploPay" : r.identifier.startsWith("lynx-") ? "LynxPayments" : r.identifier.startsWith("bspay-") ? "BSPay" : r.identifier.startsWith("glade-") ? "GladePay" : r.identifier.startsWith("applyfy-") ? "Applyfy" : r.identifier.startsWith("masterfy-") ? "Masterfy" : r.identifier.startsWith("lxpay-") ? "LXPay" : r.identifier.startsWith("cashin-") ? "Cashin Pay" : r.identifier.startsWith("iron-") ? "Iron Pay" : r.identifier.startsWith("paradise-") ? "ParadisePags" : r.identifier.startsWith("atenas-") ? "Atenas Pay" : "SigiloPay",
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
    // Archive instead of delete: a charge cleared from PENDENTES can still be paid,
    // and its record must exist for the confirmation to reach PAGOS.
    const { error } = await supabaseAdmin.from("pix_charges").update({ review_status: "ARQUIVADO" }).eq("review_status", "PENDENTE").neq("status", "PAID").not("pix_key", "is", null);
    if (error) throw new Error("Falha ao apagar pendentes");
    return { ok: true };
  });
