import type { GatewayId, GatewaySettings } from "./pix-types";

export const GATEWAY_KEYS = {
  active: "gateway_active",
  amplopay: "gateway_amplopay_enabled",
  sigilopay: "gateway_sigilopay_enabled",
  cashinpay: "gateway_cashinpay_enabled",
  ironpay: "gateway_ironpay_enabled",
  lynxpay: "gateway_lynxpay_enabled",
  bspay: "gateway_bspay_enabled",
} as const;

// AmploPay is the primary default. Explicit database settings still
// take precedence so an administrator can intentionally switch gateways.
export function resolveGatewaySettings(rows: { key: string; value: string }[]): GatewaySettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const stored = map.get(GATEWAY_KEYS.active);
  const active = stored === "sigilopay" ? "amplopay" : stored === "amplopay" || stored === "cashinpay" || stored === "ironpay" || stored === "lynxpay" || stored === "bspay" ? stored : "amplopay";
  return {
    active,
    enabled: {
      amplopay: stored === "sigilopay" ? true : map.has(GATEWAY_KEYS.amplopay) ? map.get(GATEWAY_KEYS.amplopay) === "true" : true,
      sigilopay: map.get(GATEWAY_KEYS.sigilopay) === "true",
      cashinpay: map.get(GATEWAY_KEYS.cashinpay) === "true",
      ironpay: map.get(GATEWAY_KEYS.ironpay) === "true",
      lynxpay: map.get(GATEWAY_KEYS.lynxpay) === "true",
      bspay: map.get(GATEWAY_KEYS.bspay) === "true",
    },
  };
}

/** Gateway used when the database is paused or unreachable. */
export const OFFLINE_GATEWAY: GatewayId = "amplopay";

export function offlineGatewaySettings(): GatewaySettings {
  return {
    active: OFFLINE_GATEWAY,
    enabled: { amplopay: true, sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false },
    offline: true,
  };
}

export async function loadGatewaySettings(): Promise<GatewaySettings> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("app_settings")
      .select("key, value")
      .in("key", Object.values(GATEWAY_KEYS))
      .abortSignal(AbortSignal.timeout(4000));
    if (error) throw error;
    return resolveGatewaySettings(data ?? []);
  } catch (error) {
    console.error("gateway settings unavailable, using offline gateway", error instanceof Error ? error.message : error);
    return offlineGatewaySettings();
  }
}

type ChargeInput = { identifier: string; amount: number; client: { name: string; email: string; phone: string; document: string } };

/** Creates a real Pix charge with the given gateway. */
export async function createGatewayCharge(gateway: GatewayId, input: ChargeInput) {
  const create = gateway === "amplopay" ? (await import("./amplopay.server")).createPixCharge
    : gateway === "cashinpay" ? (await import("./cashinpay.server")).createPixCharge
    : gateway === "ironpay" ? (await import("./ironpay.server")).createPixCharge
    : gateway === "lynxpay" ? (await import("./lynxpay.server")).createPixCharge
    : gateway === "bspay" ? (await import("./bspay.server")).createPixCharge
    : (await import("./sigilopay.server")).createPixCharge;
  return create(input);
}

/** Reads the real charge status from the given gateway. */
export async function fetchGatewayStatus(gateway: GatewayId, transactionId: string) {
  const mod = gateway === "amplopay" ? await import("./amplopay.server")
    : gateway === "cashinpay" ? await import("./cashinpay.server")
    : gateway === "ironpay" ? await import("./ironpay.server")
    : gateway === "lynxpay" ? await import("./lynxpay.server")
    : gateway === "bspay" ? await import("./bspay.server")
    : await import("./sigilopay.server");
  return mod.fetchTransactionStatus(transactionId);
}

/** null = legacy gateway removed from the site (history only, no remote lookup). */
export function gatewayForIdentifier(identifier: string): GatewayId | null {
  if (identifier.startsWith("amplo-")) return "amplopay";
  if (identifier.startsWith("cashin-")) return "cashinpay";
  if (identifier.startsWith("iron-")) return "ironpay";
  if (identifier.startsWith("lynx-")) return "lynxpay";
  if (identifier.startsWith("bspay-")) return "bspay";
  if (identifier.startsWith("paradise-") || identifier.startsWith("atenas-")) return null;
  return "sigilopay";
}
