import { createFileRoute } from "@tanstack/react-router";

type ChargeRow = { id: string; transaction_id: string | null; identifier: string };

export const Route = createFileRoute("/api/public/gladepay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let body: { id?: unknown; reference?: unknown };
        try {
          body = JSON.parse(raw) as { id?: unknown; reference?: unknown };
        } catch {
          return new Response("invalid json", { status: 400 });
        }
        // O aviso traz o publicId no campo id e a nossa reference no campo reference.
        const reference = typeof body.reference === "string" ? body.reference.slice(0, 200) : undefined;
        const publicId = typeof body.id === "string" ? body.id.slice(0, 200) : undefined;
        if (!reference && !publicId) return new Response("missing transaction", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { fetchTransactionStatus } = await import("@/lib/gladepay.server");
        const { isPaidStatus } = await import("@/lib/sigilopay.server");

        let row: ChargeRow | null = null;
        if (reference) {
          const { data } = await supabaseAdmin
            .from("pix_charges")
            .select("id, transaction_id, identifier")
            .eq("identifier", reference)
            .maybeSingle();
          row = (data as ChargeRow | null) ?? null;
        }
        if (!row && publicId) {
          const { data } = await supabaseAdmin
            .from("pix_charges")
            .select("id, transaction_id, identifier")
            .eq("transaction_id", publicId)
            .maybeSingle();
          row = (data as ChargeRow | null) ?? null;
        }
        if (!row || !row.identifier.startsWith("glade-") || !row.transaction_id) return new Response("unknown transaction", { status: 404 });

        // Nunca confia no corpo recebido: confirma o status direto na GladePay.
        const remote = await fetchTransactionStatus(row.transaction_id);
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
