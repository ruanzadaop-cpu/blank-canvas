export const PIX_KEY_TYPES = ["CPF", "TELEFONE", "EMAIL", "ALEATORIA"] as const;
export const GATEWAY_IDS = ["sigilopay", "cashinpay", "ironpay", "lynxpay", "bspay", "gladepay", "applyfy", "masterfy", "lxpay"] as const;
export type GatewayId = (typeof GATEWAY_IDS)[number];
/** offline = database unreachable; the fixed offline gateway is used and nothing is stored. */
export type GatewaySettings = { active: GatewayId; enabled: Record<GatewayId, boolean>; offline?: boolean };
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];
export type PixChargeView = {
  chargeId: string;
  amountCents: number;
  pixCode: string;
  status: "PENDING" | "PAID";
};