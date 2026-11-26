import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ironpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let id: string | undefined;
        try {
          const body = JSON.parse(raw) as { hash?: unknown; data?: { hash?: unknown } };
          id = typeof (body.hash ?? body.data?.hash) === "string" ? String(body.hash ?? body.data?.hash).slice(0, 200) : undefined;
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        if (!id) return new Response("missing id", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus } = await import("@/lib/ironpay.server");
        const { isPaidStatus } = await import("@/lib/sigilopay.server");
        const { data: row } = await supabaseAdmin.from("pix_charges").select("id, transaction_id, identifier").eq("transaction_id", id).maybeSingle();
        if (!row || !row.identifier.startsWith("iron-") || !row.transaction_id) return new Response("unknown transaction", { status: 404 });

        // Nunca confia no corpo recebido: confirma o status direto na Iron Pay.
        const remote = await fetchTransactionStatus(row.transaction_id);
        if (!remote) return new Response("status verification unavailable", { status: 503 });
        const paid = isPaidStatus(remote.status);
        const { error } = await supabaseAdmin.from("pix_charges")
          .update({ status: paid ? "PAID" : remote.status, paid_at: paid ? (remote.payedAt ?? new Date().toISOString()) : null })
          .eq("id", row.id).neq("status", "PAID");
        if (error) return new Response("could not record status", { status: 500 });
        return Response.json({ received: true });
      },
    },
  },
});
