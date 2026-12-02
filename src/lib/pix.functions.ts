import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PIX_KEY_TYPES, type PixChargeView } from "./pix-types";

// Dados de contato de preenchimento exigidos pela API da SigiloPay.
// A tela de identificação coleta somente nome completo e chave Pix.
const GATEWAY_PLACEHOLDER = {
  email: "cliente@pix-checkout.local",
  phone: "11999990000",
  document: "52998224725",
} as const;

const createSchema = z.object({
  requestId: z.string().uuid().optional(),
  amountCents: z.number().int().min(100).max(100000000),
  name: z.string().trim().min(3).max(120),
  pixKey: z.string().trim().min(3).max(200),
  pixKeyType: z.enum(PIX_KEY_TYPES),
});

export const createPixCharge = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createSchema.parse(data))
  .handler(async ({ data }): Promise<PixChargeView> => {
    const { isPaidStatus } = await import("./sigilopay.server");
    const { runCheckoutOnce, checkoutFingerprint } = await import("./pix-idempotency.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadGatewaySettings, createGatewayCharge } = await import("./payment-gateway.server");
    const gateways = await loadGatewaySettings();
    const client = {
      name: data.name,
      email: GATEWAY_PLACEHOLDER.email,
      phone: GATEWAY_PLACEHOLDER.phone,
      document: GATEWAY_PLACEHOLDER.document,
    };
    const prefixes = { amplopay: "amplo", cashinpay: "cashin", ironpay: "iron", sigilopay: "crypto" } as const;

    // Banco de dados indisponível: gera o Pix direto na gateway fixa, sem gravar nada.
    if (gateways.offline) {
      const { requestId: offlineSupplied, ...offlinePayment } = data;
      const offlineFingerprint = await checkoutFingerprint(offlinePayment);
      const offlineRequestId = offlineSupplied ?? offlineFingerprint;
      const { runOfflineCheckoutOnce, signOfflineChargeId } = await import("./pix-offline.server");
      return runOfflineCheckoutOnce(offlineRequestId, offlineFingerprint, async () => {
        const charge = await createGatewayCharge(gateways.active, {
          identifier: `${prefixes[gateways.active]}-${offlineRequestId}`,
          amount: Number((data.amountCents / 100).toFixed(2)),
          client,
        });
        return {
          chargeId: signOfflineChargeId(gateways.active, charge.transactionId),
          amountCents: data.amountCents,
          pixCode: charge.pixCode,
          status: isPaidStatus(charge.status) ? "PAID" : "PENDING",
        };
      });
    }

    // Validação server-side: impede criar cobrança da opção 90 enquanto bloqueada,
    // mesmo em requisição direta fora da interface.
    if (data.amountCents === 9000) {
      const { data: setting, error } = await supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", "option_90_blocked")
        .maybeSingle();
      if (error) throw new Error("Não foi possível verificar disponibilidade.");
      if (setting?.value === "true") throw new Error("Opção temporariamente indisponível.");
    }

    // Legacy clients also share a short-lived, payload-specific reservation.
    const { requestId: suppliedId, ...paymentData } = data;
    const fingerprint = await checkoutFingerprint(paymentData);
    const legacyHash = await checkoutFingerprint([fingerprint, Math.floor(Date.now() / 300000)]);
    const requestId = suppliedId ?? `${legacyHash.slice(0, 8)}-${legacyHash.slice(8, 12)}-4${legacyHash.slice(13, 16)}-8${legacyHash.slice(17, 20)}-${legacyHash.slice(20, 32)}`;
    return runCheckoutOnce({
      reserve: async (id, payloadFingerprint) => {
        const { error } = await supabaseAdmin.from("pix_checkout_requests").insert({ request_id: id, payload_fingerprint: payloadFingerprint });
        if (error && error.code !== "23505") throw new Error("Não foi possível iniciar o pagamento.");
        return !error;
      },
      read: async (id) => {
        const { data: reservation, error } = await supabaseAdmin.from("pix_checkout_requests").select("payload_fingerprint, charge_id").eq("request_id", id).maybeSingle();
        if (error) throw new Error("Não foi possível consultar o pagamento.");
        return reservation;
      },
      result: async (id) => {
        const { data: row, error } = await supabaseAdmin.from("pix_charges").select("id, amount_cents, pix_code, status").eq("id", id).maybeSingle();
        if (error) throw new Error("Não foi possível consultar a cobrança.");
        return row?.pix_code ? { chargeId: row.id, amountCents: row.amount_cents, pixCode: row.pix_code, status: isPaidStatus(row.status) ? "PAID" : "PENDING" } : null;
      },
      complete: async (id, chargeId) => {
        const { error } = await supabaseAdmin.from("pix_checkout_requests").update({ charge_id: chargeId }).eq("request_id", id);
        if (error) throw new Error("Não foi possível concluir o registro do pagamento.");
      },
    }, requestId, fingerprint, async () => {
    if (!gateways.enabled[gateways.active]) throw new Error("Pagamentos temporariamente indisponíveis.");
    const identifier = `${prefixes[gateways.active]}-${requestId}`;
    const charge = await createGatewayCharge(gateways.active, {
      identifier,
      amount: Number((data.amountCents / 100).toFixed(2)),
      client,
    });

    const { data: row, error } = await supabaseAdmin
      .from("pix_charges")
      .insert({
        identifier,
        transaction_id: charge.transactionId,
        amount_cents: data.amountCents,
        customer_name: data.name,
        customer_email: GATEWAY_PLACEHOLDER.email,
        customer_phone: GATEWAY_PLACEHOLDER.phone,
        customer_document: GATEWAY_PLACEHOLDER.document,
        pix_code: charge.pixCode,
        pix_key: data.pixKey,
        pix_key_type: data.pixKeyType,
        webhook_token: charge.webhookToken,
        status: charge.status,
      })
      .select("id")
      .single();

    if (error || !row) {
      console.error("pix_charges insert failed", error);
      throw new Error("Não foi possível registrar a cobrança.");
    }

    return {
      chargeId: row.id,
      amountCents: data.amountCents,
      pixCode: charge.pixCode,
      status: isPaidStatus(charge.status) ? "PAID" : "PENDING",
    };
    });
  });

export const getPixChargeStatus = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ chargeId: z.union([z.string().uuid(), z.string().startsWith("off.").max(400)]) }).parse(data))
  .handler(async ({ data }): Promise<{ status: "PENDING" | "PAID" }> => {
    const { fetchTransactionStatus, isPaidStatus } = await import("./sigilopay.server");

    // Cobrança criada sem banco de dados: consulta direto na gateway.
    if (data.chargeId.startsWith("off.")) {
      const { readOfflineChargeId } = await import("./pix-offline.server");
      const offline = readOfflineChargeId(data.chargeId);
      if (!offline) return { status: "PENDING" };
      const { fetchGatewayStatus } = await import("./payment-gateway.server");
      const remote = await fetchGatewayStatus(offline.gateway, offline.transactionId).catch(() => null);
      return { status: remote && isPaidStatus(remote.status) ? "PAID" : "PENDING" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("pix_charges")
      .select("status, transaction_id, identifier")
      .eq("id", data.chargeId)
      .maybeSingle();

    if (!row) return { status: "PENDING" };
    if (isPaidStatus(row.status)) return { status: "PAID" };
    if (!row.transaction_id) return { status: "PENDING" };

    const { gatewayForIdentifier } = await import("./payment-gateway.server");
    const gateway = gatewayForIdentifier(row.identifier);
    if (!gateway) return { status: "PENDING" };
    const remote = gateway === "amplopay"
      ? await (await import("./amplopay.server")).fetchTransactionStatus(row.transaction_id)
      : gateway === "cashinpay"
        ? await (await import("./cashinpay.server")).fetchTransactionStatus(row.transaction_id)
        : gateway === "ironpay"
          ? await (await import("./ironpay.server")).fetchTransactionStatus(row.transaction_id)
          : await fetchTransactionStatus(row.transaction_id);
    if (remote && isPaidStatus(remote.status)) {
      await supabaseAdmin
        .from("pix_charges")
        .update({ status: "PAID", paid_at: remote.payedAt ?? new Date().toISOString() })
        .eq("id", data.chargeId)
        .neq("status", "PAID");
      return { status: "PAID" };
    }
    if (remote && remote.status.toUpperCase() !== row.status.toUpperCase()) {
      await supabaseAdmin.from("pix_charges").update({ status: remote.status }).eq("id", data.chargeId).neq("status", "PAID");
    }
    return { status: "PENDING" };
  });
