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
  amountCents: z.number().int().min(100).max(100000000),
  name: z.string().trim().min(3).max(120),
  pixKey: z.string().trim().min(3).max(200),
  pixKeyType: z.enum(PIX_KEY_TYPES),
});

export const createPixCharge = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createSchema.parse(data))
  .handler(async ({ data }): Promise<PixChargeView> => {
    const { livePaymentsAuthorized, createSimulatedCharge } = await import("./payment-safety.server");
    if (!livePaymentsAuthorized()) {
      const { getDepositOptionAvailability } = await import("./option-settings.functions");
      if (data.amountCents === 9000 && (await getDepositOptionAvailability()).option90Blocked) {
        throw new Error("Opção temporariamente indisponível.");
      }
      return createSimulatedCharge(data.amountCents);
    }
    const { createPixCharge: createRemoteCharge } = await import("./sigilopay.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Validação server-side: impede criar cobrança da opção 90 enquanto bloqueada,
    // mesmo em requisição direta fora da interface.
    if (data.amountCents === 9000) {
      const { data: setting } = await supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", "option_90_blocked")
        .maybeSingle();
      if (setting?.value === "true") throw new Error("Opção temporariamente indisponível.");
    }

    const identifier = `crypto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const charge = await createRemoteCharge({
      identifier,
      amount: Number((data.amountCents / 100).toFixed(2)),
      client: {
        name: data.name,
        email: GATEWAY_PLACEHOLDER.email,
        phone: GATEWAY_PLACEHOLDER.phone,
        document: GATEWAY_PLACEHOLDER.document,
      },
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
      status: "PENDING",
    };
  });

export const getPixChargeStatus = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ chargeId: z.union([z.string().uuid(), z.string().regex(/^sim-[0-9a-f-]{36}$/)]) }).parse(data))
  .handler(async ({ data }): Promise<{ status: "PENDING" | "PAID" }> => {
    const { livePaymentsAuthorized, simulationStatus } = await import("./payment-safety.server");
    if (data.chargeId.startsWith("sim-") || !livePaymentsAuthorized()) return simulationStatus();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { fetchTransactionStatus, isPaidStatus } = await import("./sigilopay.server");

    const { data: row } = await supabaseAdmin
      .from("pix_charges")
      .select("status, transaction_id")
      .eq("id", data.chargeId)
      .maybeSingle();

    if (!row) return { status: "PENDING" };
    if (isPaidStatus(row.status)) return { status: "PAID" };
    if (!row.transaction_id) return { status: "PENDING" };

    const remote = await fetchTransactionStatus(row.transaction_id);
    if (remote && isPaidStatus(remote.status)) {
      await supabaseAdmin
        .from("pix_charges")
        .update({ status: "PAID", paid_at: remote.payedAt ?? new Date().toISOString() })
        .eq("id", data.chargeId);
      return { status: "PAID" };
    }
    if (remote && remote.status.toUpperCase() !== row.status.toUpperCase()) {
      await supabaseAdmin.from("pix_charges").update({ status: remote.status }).eq("id", data.chargeId);
    }
    return { status: "PENDING" };
  });
