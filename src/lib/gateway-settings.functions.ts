import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { z } from "zod";
import { GATEWAY_IDS, type GatewaySettings } from "./pix-types";

async function assertAdmin(token?: string) {
  const { verifyAdminToken } = await import("./admin-token.server");
  if (verifyAdminToken(token)) return;
  const session = await useSession<{ authenticated?: boolean }>({
    password: process.env["ADMIN_SESSION_SECRET"]!,
    name: "crypto-admin",
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  });
  if (!session.data.authenticated) throw new Error("Unauthorized");
}

type AdminGatewayView = GatewaySettings & { configured: Record<(typeof GATEWAY_IDS)[number], boolean> };

async function view(): Promise<AdminGatewayView> {
  const { loadGatewaySettings } = await import("./payment-gateway.server");
  const settings = await loadGatewaySettings();
  return {
    ...settings,
    configured: {
      sigilopay: Boolean(process.env["SIGILOPAY_PUBLIC_KEY"] && process.env["SIGILOPAY_SECRET_KEY"]),
      cashinpay: Boolean(process.env["CASHIN_PAY_API_KEY"]),
      ironpay: Boolean(process.env["IRON_PAY_TOKEN"] && process.env["IRON_PAY_OFFER_HASH"]),
      lynxpay: Boolean(process.env["LYNXPAY_PRIVATE_KEY"]),
      bspay: Boolean(process.env["BSPAY_PUBLIC_KEY"] && process.env["BSPAY_PRIVATE_KEY"]),
      gladepay: Boolean(process.env["GLADEPAY_PRIVATE_KEY"]),
      applyfy: Boolean(process.env["APPLYFY_PUBLIC_KEY"] && process.env["APPLYFY_SECRET_KEY"]),
      masterfy: Boolean(process.env["MASTERFY_PRIVATE_KEY"]),
      lxpay: Boolean(process.env["LXPAY_PUBLIC_KEY"] && process.env["LXPAY_SECRET_KEY"]),
    },
  };
}

export const getGatewaySettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    return view();
  });

export const updateGatewaySettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      token: z.string().optional(),
      active: z.enum(GATEWAY_IDS).optional(),
      enable: z.object({ gateway: z.enum(GATEWAY_IDS), enabled: z.boolean() }).optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { GATEWAY_KEYS } = await import("./payment-gateway.server");
    if ((await view()).offline) throw new Error("Banco de dados indisponível");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const rows: { key: string; value: string; updated_at: string }[] = [];
    if (data.active) {
      rows.push({ key: GATEWAY_KEYS.active, value: data.active, updated_at: now });
      rows.push({ key: GATEWAY_KEYS.activeExplicit, value: "true", updated_at: now });
    }
    if (data.enable) rows.push({ key: GATEWAY_KEYS[data.enable.gateway], value: String(data.enable.enabled), updated_at: now });
    if (rows.length) {
      const { error } = await supabaseAdmin.from("app_settings").upsert(rows);
      if (error) throw new Error("Falha ao salvar configuração");
    }
    return view();
  });
