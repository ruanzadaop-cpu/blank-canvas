import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/amplopay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { parseWebhook, validWebhookToken } = await import("@/lib/pix-webhook.server");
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
        const { fetchTransactionStatus } = await import("@/lib/amplopay.server");
        const { isPaidStatus } = await import("@/lib/sigilopay.server");

        const query = supabaseAdmin.from("pix_charges").select("id, webhook_token, transaction_id, identifier");
        const { data: row } = transactionId
          ? await query.eq("transaction_id", transactionId).maybeSingle()
          : await query.eq("identifier", identifier ?? "").maybeSingle();

        if (!row || !row.identifier.startsWith("amplo-")) return new Response("unknown transaction", { status: 404 });

        const suppliedToken =
          payload.token ??
          request.headers.get("x-webhook-token") ??
          undefined;
        if (!validWebhookToken(row.webhook_token, suppliedToken)) {
          return new Response("invalid token", { status: 401 });
        }

        // Nunca confia apenas no corpo recebido: confirma o status na AmploPay.
        const remote = row.transaction_id ? await fetchTransactionStatus(row.transaction_id) : null;
        if (!remote) return new Response("status verification unavailable", { status: 503 });
        const status = remote.status;
        const paid = isPaidStatus(status);

        const { error } = await supabaseAdmin
          .from("pix_charges")
          .update({
            status: paid ? "PAID" : status,
            paid_at: paid ? (remote.payedAt ?? new Date().toISOString()) : null,
          })
          .eq("id", row.id)
          // A confirmed payment is settled: later notifications never undo or re-date it.
          .neq("status", "PAID");

        if (error) return new Response("could not record status", { status: 500 });

        return Response.json({ received: true, status: paid ? "PAID" : status });
      },
    },
  },
});
