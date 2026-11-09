import type { GatewayId, GatewaySettings } from "./pix-types";

export const GATEWAY_KEYS = {
  active: "gateway_active",
  paradisepags: "gateway_paradisepags_enabled",
  sigilopay: "gateway_sigilopay_enabled",
} as const;

// Defaults: ParadisePags is the chosen gateway but stays OFF until validated;
// SigiloPay stays saved but disabled.
export function resolveGatewaySettings(rows: { key: string; value: string }[]): GatewaySettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const active = map.get(GATEWAY_KEYS.active) === "sigilopay" ? "sigilopay" : "paradisepags";
  return {
    active,
    enabled: {
      paradisepags: map.get(GATEWAY_KEYS.paradisepags) === "true",
      sigilopay: map.get(GATEWAY_KEYS.sigilopay) === "true",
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
  if (identifier.startsWith("paradise-")) return "paradisepags";
  if (identifier.startsWith("atenas-")) return null;
  return "sigilopay";
}
