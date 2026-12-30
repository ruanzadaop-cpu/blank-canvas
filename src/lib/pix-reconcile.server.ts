import { gatewayForIdentifier } from "./payment-gateway.server";

/** Confirms pending charges with the gateway (oldest-checked first). Never marks paid without a remote PAID status. */
export async function reconcilePendingCharges(limit = 25): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sigilo = await import("./sigilopay.server");
  const cashin = await import("./cashinpay.server");
  const iron = await import("./ironpay.server");
  const lynx = await import("./lynxpay.server");
  const bspay = await import("./bspay.server");
  const glade = await import("./gladepay.server");
  const applyfy = await import("./applyfy.server");
  const masterfy = await import("./masterfy.server");
  const lxpay = await import("./lxpay.server");
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await supabaseAdmin
    .from("pix_charges")
    .select("id, identifier, transaction_id, status")
    .eq("status", "PENDING")
    .not("transaction_id", "is", null)
    .gte("created_at", since)
    .order("updated_at", { ascending: true })
    .limit(limit);
  let confirmed = 0;
  await Promise.all((data ?? []).map(async (row) => {
    const gateway = gatewayForIdentifier(row.identifier);
    if (!gateway || !row.transaction_id) return;
    const remote = await (gateway === "cashinpay" ? cashin : gateway === "ironpay" ? iron : gateway === "lynxpay" ? lynx : gateway === "bspay" ? bspay : gateway === "gladepay" ? glade : gateway === "applyfy" ? applyfy : gateway === "masterfy" ? masterfy : gateway === "lxpay" ? lxpay : sigilo).fetchTransactionStatus(row.transaction_id).catch(() => null);
    const paid = remote ? sigilo.isPaidStatus(remote.status) : false;
    // Only a PENDING row can become PAID, so a payment is never confirmed twice.
    await supabaseAdmin.from("pix_charges")
      .update(paid ? { status: "PAID", paid_at: remote?.payedAt ?? new Date().toISOString() } : { status: remote?.status?.toUpperCase() === "PENDING" || !remote ? "PENDING" : remote.status })
      .eq("id", row.id).eq("status", "PENDING");
    if (paid) confirmed++;
  }));
  return confirmed;
}
