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
  .handler(async ({ data: input }): Promise<PendingRecord[]> => {
  await assertAdmin(input.token);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("pix_charges")
    .select("id, customer_name, pix_key, pix_key_type, amount_cents, status, review_status, created_at")
    .not("pix_key", "is", null)
    .in("review_status", input.review === "PAGO" ? ["PAGO", "PROCESSADO"] : ["PENDENTE"])
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Falha ao carregar pendentes");
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.customer_name,
    pixKey: r.pix_key ?? "",
    pixKeyType: r.pix_key_type ?? "",
    amountCents: r.amount_cents,
    paymentStatus: r.status,
    reviewStatus: r.review_status,
    createdAt: r.created_at,
  }));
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
    const { error } = await supabaseAdmin.from("pix_charges").delete().eq("review_status", "PENDENTE").not("pix_key", "is", null);
    if (error) throw new Error("Falha ao apagar pendentes");
    return { ok: true };
  });
