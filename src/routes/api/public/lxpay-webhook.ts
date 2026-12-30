import { createFileRoute } from "@tanstack/react-router";

type ChargeRow = { id: string; transaction_id: string | null; identifier: string };

export const Route = createFileRoute("/api/public/lxpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let body: { data?: { transactionId?: unknown; externalReference?: unknown } | null };
        try {
          body = JSON.parse(raw) as typeof body;
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        // O aviso traz o id da venda e a nossa referência (idempotencyKey) em data.
        const reference = typeof body?.data?.externalReference === "string" ? body.data.externalReference.slice(0, 200) : undefined;
        const paymentId = typeof body?.data?.transactionId === "string" ? body.data.transactionId.slice(0, 200) : undefined;
        if (!reference && !paymentId) return new Response("missing transaction", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus } = await import("@/lib/lxpay.server");
        const { isPaidStatus } = await import("@/lib/sigilopay.server");

        let row: ChargeRow | null = null;
        if (paymentId) {
          const { data } = await supabaseAdmin
            .from("pix_charges")
            .select("id, transaction_id, identifier")
            .eq("transaction_id", paymentId)
            .maybeSingle();
          row = (data as ChargeRow | null) ?? null;
        }
        if (!row && reference) {
          const { data } = await supabaseAdmin
            .from("pix_charges")
            .select("id, transaction_id, identifier")
            .eq("identifier", reference)
            .maybeSingle();
          row = (data as ChargeRow | null) ?? null;
        }
        // A cobrança pode ser criada na gateway instantes antes de ser gravada no
        // banco. Responder 503 permite que a LXPay reenvie o webhook após a corrida.
        if (!row) return new Response("charge not registered yet; retry webhook", { status: 503 });
        if (!row.identifier.startsWith("lxpay-") || !row.transaction_id) {
          return Response.json({ received: true, status: "UNKNOWN" });
        }

        // O segredo de assinatura do aviso não é guardado (só as duas chaves são pedidas),
        // então o corpo nunca é confiado: o status é confirmado direto na LXPay com as
        // chaves da conta. 503 faz ela reenviar.
        const remote = await fetchTransactionStatus(row.transaction_id).catch(() => null);
        if (!remote) return new Response("status verification unavailable", { status: 503 });
        const paid = isPaidStatus(remote.status);
        const { error } = await supabaseAdmin
          .from("pix_charges")
          .update({ status: paid ? "PAID" : remote.status, paid_at: paid ? (remote.payedAt ?? new Date().toISOString()) : null })
          .eq("id", row.id)
          .neq("status", "PAID");
        if (error) return new Response("could not record status", { status: 500 });
        return Response.json({ received: true });
      },
    },
  },
});
