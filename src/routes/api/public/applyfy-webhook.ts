import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/applyfy-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { parseWebhook, resolveWebhookOutcome, validWebhookToken } = await import("@/lib/pix-webhook.server");
        const raw = await request.text();
        let payload: ReturnType<typeof parseWebhook>;
        try {
          payload = parseWebhook(JSON.parse(raw));
        } catch {
          return new Response("invalid json", { status: 400 });
        }

        const { transactionId, identifier } = payload;
        if (!transactionId && !identifier) return new Response("missing id", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus } = await import("@/lib/applyfy.server");

        const query = supabaseAdmin.from("pix_charges").select("id, webhook_token, transaction_id, identifier");
        const { data: row } = transactionId
          ? await query.eq("transaction_id", transactionId).maybeSingle()
          : await query.eq("identifier", identifier ?? "").maybeSingle();

        if (!row || !row.identifier.startsWith("applyfy-")) return new Response("unknown transaction", { status: 404 });

        const suppliedToken =
          payload.token ??
          request.headers.get("x-webhook-token") ??
          undefined;
        if (!validWebhookToken(row.webhook_token, suppliedToken)) {
          return new Response("invalid token", { status: 401 });
        }

        // The per-charge token authenticates the sender. The status is still checked
        // with Applyfy, but an unavailable status query (rate limit, outage) must
        // not leave a confirmed payment pending.
        let remote = row.transaction_id ? await fetchTransactionStatus(row.transaction_id).catch(() => null) : null;
        if (!remote && row.transaction_id) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          remote = await fetchTransactionStatus(row.transaction_id).catch(() => null);
        }
        const outcome = resolveWebhookOutcome(payload, remote);
        if (!outcome) return Response.json({ received: true, status: "UNCHANGED" });
        if (!remote) console.warn("Applyfy webhook: status query unavailable, recorded the authenticated notification");

        const { error } = await supabaseAdmin
          .from("pix_charges")
          .update({ status: outcome.status, paid_at: outcome.paidAt })
          .eq("id", row.id)
          // A confirmed payment is settled: later notifications never undo or re-date it.
          .neq("status", "PAID");

        if (error) return new Response("could not record status", { status: 500 });

        return Response.json({ received: true, status: outcome.status });
      },
    },
  },
});
