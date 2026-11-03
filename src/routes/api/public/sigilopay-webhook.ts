import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const webhookSchema = z.object({
  transactionId: z.string().min(1).max(200).optional(),
  id: z.string().min(1).max(200).optional(),
  status: z.string().max(50).optional(),
  payedAt: z.string().max(100).nullable().optional(),
  clientIdentifier: z.string().min(1).max(200).optional(),
  identifier: z.string().min(1).max(200).optional(),
  webhookToken: z.string().max(500).optional(),
  token: z.string().max(500).optional(),
});

export const Route = createFileRoute("/api/public/sigilopay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { livePaymentsAuthorized } = await import("@/lib/payment-safety.server");
        if (!livePaymentsAuthorized()) return Response.json({ received: false, mode: "simulation" }, { status: 403 });
        const raw = await request.text();
        let payload: z.infer<typeof webhookSchema>;
        try {
          payload = webhookSchema.parse(JSON.parse(raw));
        } catch {
          return new Response("invalid json", { status: 400 });
        }

        const transactionId = payload.transactionId ?? payload.id;
        const identifier = payload.clientIdentifier ?? payload.identifier;
        if (!transactionId && !identifier) return new Response("missing id", { status: 400 });
        if (!transactionId && !identifier) return new Response("missing id", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus, isPaidStatus } = await import("@/lib/sigilopay.server");

        const query = supabaseAdmin.from("pix_charges").select("id, webhook_token, transaction_id");
        const { data: row } = transactionId
          ? await query.eq("transaction_id", transactionId).maybeSingle()
          : await query.eq("identifier", identifier ?? "").maybeSingle();

        if (!row) return new Response("unknown transaction", { status: 404 });

        const suppliedToken =
          payload.webhookToken ??
          payload.token ??
          request.headers.get("x-webhook-token") ??
          undefined;
        if (row.webhook_token && suppliedToken !== row.webhook_token) {
          return new Response("invalid token", { status: 401 });
        }

        // Nunca confia apenas no corpo recebido: confirma o status na SigiloPay.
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
          .eq("id", row.id);

        if (error) return new Response("could not record status", { status: 500 });

        return Response.json({ received: true, status: paid ? "PAID" : status });
      },
    },
  },
});
