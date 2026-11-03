import { createFileRoute } from "@tanstack/react-router";

type WebhookPayload = {
  transactionId?: string;
  id?: string;
  status?: string;
  payedAt?: string | null;
  clientIdentifier?: string;
  identifier?: string;
  webhookToken?: string;
  token?: string;
};

export const Route = createFileRoute("/api/public/sigilopay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let payload: WebhookPayload;
        try {
          payload = JSON.parse(raw) as WebhookPayload;
        } catch {
          return new Response("invalid json", { status: 400 });
        }

        const transactionId = payload.transactionId ?? payload.id;
        const identifier = payload.clientIdentifier ?? payload.identifier;
        if (!transactionId && !identifier) return new Response("missing id", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus, isPaidStatus } = await import("@/lib/sigilopay.server");

        const query = supabaseAdmin.from("pix_charges").select("id, webhook_token, transaction_id");
        const { data: row } = transactionId
          ? await query.eq("transaction_id", transactionId).maybeSingle()
          : await query.eq("identifier", identifier!).maybeSingle();

        if (!row) return new Response("unknown transaction", { status: 404 });

        const suppliedToken =
          payload.webhookToken ??
          payload.token ??
          request.headers.get("x-webhook-token") ??
          undefined;
        if (row.webhook_token && suppliedToken && suppliedToken !== row.webhook_token) {
          return new Response("invalid token", { status: 401 });
        }

        // Nunca confia apenas no corpo recebido: confirma o status na SigiloPay.
        const remote = row.transaction_id ? await fetchTransactionStatus(row.transaction_id) : null;
        const status = remote?.status ?? payload.status ?? "PENDING";
        const paid = isPaidStatus(status);

        await supabaseAdmin
          .from("pix_charges")
          .update({
            status: paid ? "PAID" : status,
            paid_at: paid ? (remote?.payedAt ?? payload.payedAt ?? new Date().toISOString()) : null,
          })
          .eq("id", row.id);

        return Response.json({ received: true, status: paid ? "PAID" : status });
      },
    },
  },
});
