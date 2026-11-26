import type { GatewayId, GatewaySettings } from "./pix-types";

export const GATEWAY_KEYS = {
  active: "gateway_active",
  amplopay: "gateway_amplopay_enabled",
  sigilopay: "gateway_sigilopay_enabled",
  cashinpay: "gateway_cashinpay_enabled",
  ironpay: "gateway_ironpay_enabled",
} as const;

// Defaults: AmploPay is the chosen gateway but stays OFF until validated;
// SigiloPay stays saved but disabled. Removed gateways' keys are ignored.
export function resolveGatewaySettings(rows: { key: string; value: string }[]): GatewaySettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const stored = map.get(GATEWAY_KEYS.active);
  const active = stored === "sigilopay" || stored === "cashinpay" || stored === "ironpay" ? stored : "amplopay";
  return {
    active,
    enabled: {
      amplopay: map.get(GATEWAY_KEYS.amplopay) === "true",
      sigilopay: map.get(GATEWAY_KEYS.sigilopay) === "true",
      cashinpay: map.get(GATEWAY_KEYS.cashinpay) === "true",
      ironpay: map.get(GATEWAY_KEYS.ironpay) === "true",
    },
  };
}

export async function loadGatewaySettings(): Promise<GatewaySettings> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("app_settings")
    .select("key, value")
    .in("key", Object.values(GATEWAY_KEYS));
  if (error) throw new Error("Não foi possível verificar a gateway de pagamento.");
  return resolveGatewaySettings(data ?? []);
}

/** null = legacy gateway removed from the site (history only, no remote lookup). */
export function gatewayForIdentifier(identifier: string): GatewayId | null {
  if (identifier.startsWith("amplo-")) return "amplopay";
  if (identifier.startsWith("cashin-")) return "cashinpay";
  if (identifier.startsWith("iron-")) return "ironpay";
  if (identifier.startsWith("paradise-") || identifier.startsWith("atenas-")) return null;
  return "sigilopay";
}
