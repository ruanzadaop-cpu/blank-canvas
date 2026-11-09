import { createFileRoute } from "@tanstack/react-router";

// ParadisePags postback. The body is only a hint: status is always re-checked
// remotely with our API key before anything is recorded.
export const Route = createFileRoute("/api/public/paradisepags-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown>;
        try {
          body = JSON.parse(await request.text());
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        const transactionId = body["transaction_id"] ?? body["id"];
        const reference = body["external_id"] ?? body["reference"];
        if (!transactionId && !reference) return new Response("missing id", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { isPaidStatus } = await import("@/lib/sigilopay.server");
        const { fetchParadiseStatus } = await import("@/lib/paradisepags.server");

        const query = supabaseAdmin.from("pix_charges").select("id, transaction_id, identifier");
        const { data: row } = transactionId
          ? await query.eq("transaction_id", String(transactionId)).maybeSingle()
          : await query.eq("identifier", String(reference)).maybeSingle();
        if (!row || !row.identifier.startsWith("paradise-") || !row.transaction_id) {
          return new Response("unknown transaction", { status: 404 });
        }

        const remote = await fetchParadiseStatus(row.transaction_id);
        if (!remote) return new Response("status verification unavailable", { status: 503 });
        const paid = isPaidStatus(remote.status);
        const { error } = await supabaseAdmin
          .from("pix_charges")
          .update({ status: paid ? "PAID" : remote.status, paid_at: paid ? (remote.payedAt ?? new Date().toISOString()) : null })
          .eq("id", row.id);
        if (error) return new Response("could not record status", { status: 500 });
        return Response.json({ received: true, status: paid ? "PAID" : remote.status });
      },
    },
  },
});
