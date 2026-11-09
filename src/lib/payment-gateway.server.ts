import type { GatewayId, GatewaySettings } from "./pix-types";

export const GATEWAY_KEYS = {
  active: "gateway_active",
  atenaspay: "gateway_atenaspay_enabled",
  sigilopay: "gateway_sigilopay_enabled",
} as const;

// Defaults: Atenas Pay is the chosen gateway but stays OFF until tested;
// SigiloPay stays saved but disabled.
export function resolveGatewaySettings(rows: { key: string; value: string }[]): GatewaySettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const active = map.get(GATEWAY_KEYS.active) === "sigilopay" ? "sigilopay" : "atenaspay";
  return {
    active,
    enabled: {
      atenaspay: map.get(GATEWAY_KEYS.atenaspay) === "true",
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

export function gatewayForIdentifier(identifier: string): GatewayId {
  return identifier.startsWith("atenas-") ? "atenaspay" : "sigilopay";
}
