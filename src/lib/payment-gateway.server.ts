import { GATEWAY_IDS, type GatewayId, type GatewaySettings } from "./pix-types";

export const GATEWAY_KEYS = {
  active: "gateway_active",
  activeExplicit: "gateway_active_explicit",
  sigilopay: "gateway_sigilopay_enabled",
  cashinpay: "gateway_cashinpay_enabled",
  ironpay: "gateway_ironpay_enabled",
  lynxpay: "gateway_lynxpay_enabled",
  bspay: "gateway_bspay_enabled",
  gladepay: "gateway_gladepay_enabled",
  applyfy: "gateway_applyfy_enabled",
  masterfy: "gateway_masterfy_enabled",
  lxpay: "gateway_lxpay_enabled",
} as const;

const DEFAULT_GATEWAY: GatewayId = "lxpay";

function isGateway(id: string | undefined): id is GatewayId {
  return (GATEWAY_IDS as readonly string[]).includes(id ?? "");
}

// Keep an explicit administrator choice. On a fresh configuration, LXPay is
// the primary gateway and is enabled by default; explicit saved toggles win.
export function resolveGatewaySettings(rows: { key: string; value: string }[]): GatewaySettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const stored = map.get(GATEWAY_KEYS.active);
  const hasExplicitChoice = map.get(GATEWAY_KEYS.activeExplicit) === "true";
  const on = (id: GatewayId) => map.get(GATEWAY_KEYS[id]) === "true"
    || (!hasExplicitChoice && id === DEFAULT_GATEWAY);
  return {
    active: hasExplicitChoice && isGateway(stored) ? stored : DEFAULT_GATEWAY,
    enabled: { sigilopay: on("sigilopay"), cashinpay: on("cashinpay"), ironpay: on("ironpay"), lynxpay: on("lynxpay"), bspay: on("bspay"), gladepay: on("gladepay"), applyfy: on("applyfy"), masterfy: on("masterfy"), lxpay: on("lxpay") },
  };
}

/** Gateway used when the database is paused or unreachable. */
export const OFFLINE_GATEWAY: GatewayId = "lxpay";

export function offlineGatewaySettings(): GatewaySettings {
  return {
    active: OFFLINE_GATEWAY,
    enabled: { sigilopay: false, cashinpay: false, ironpay: false, lynxpay: false, bspay: false, gladepay: false, applyfy: false, masterfy: false, lxpay: true },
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
  const create = gateway === "cashinpay" ? (await import("./cashinpay.server")).createPixCharge
    : gateway === "ironpay" ? (await import("./ironpay.server")).createPixCharge
    : gateway === "lynxpay" ? (await import("./lynxpay.server")).createPixCharge
    : gateway === "bspay" ? (await import("./bspay.server")).createPixCharge
    : gateway === "gladepay" ? (await import("./gladepay.server")).createPixCharge
    : gateway === "applyfy" ? (await import("./applyfy.server")).createPixCharge
    : gateway === "masterfy" ? (await import("./masterfy.server")).createPixCharge
    : gateway === "lxpay" ? (await import("./lxpay.server")).createPixCharge
    : (await import("./sigilopay.server")).createPixCharge;
  return create(input);
}

/** Reads the real charge status from the given gateway. */
export async function fetchGatewayStatus(gateway: GatewayId, transactionId: string) {
  const mod = gateway === "cashinpay" ? await import("./cashinpay.server")
    : gateway === "ironpay" ? await import("./ironpay.server")
    : gateway === "lynxpay" ? await import("./lynxpay.server")
    : gateway === "bspay" ? await import("./bspay.server")
    : gateway === "gladepay" ? await import("./gladepay.server")
    : gateway === "applyfy" ? await import("./applyfy.server")
    : gateway === "masterfy" ? await import("./masterfy.server")
    : gateway === "lxpay" ? await import("./lxpay.server")
    : await import("./sigilopay.server");
  return mod.fetchTransactionStatus(transactionId);
}

/** null = legacy gateway removed from the site (history only, no remote lookup). */
export function gatewayForIdentifier(identifier: string): GatewayId | null {
  if (identifier.startsWith("cashin-")) return "cashinpay";
  if (identifier.startsWith("iron-")) return "ironpay";
  if (identifier.startsWith("lynx-")) return "lynxpay";
  if (identifier.startsWith("bspay-")) return "bspay";
  if (identifier.startsWith("glade-")) return "gladepay";
  if (identifier.startsWith("applyfy-")) return "applyfy";
  if (identifier.startsWith("masterfy-")) return "masterfy";
  if (identifier.startsWith("lxpay-")) return "lxpay";
  if (identifier.startsWith("amplo-") || identifier.startsWith("paradise-") || identifier.startsWith("atenas-")) return null;
  return "sigilopay";
}
