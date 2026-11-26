export const PIX_KEY_TYPES = ["CPF", "TELEFONE", "EMAIL", "ALEATORIA"] as const;
export const GATEWAY_IDS = ["amplopay", "sigilopay", "cashinpay", "ironpay"] as const;
export type GatewayId = (typeof GATEWAY_IDS)[number];
export type GatewaySettings = { active: GatewayId; enabled: Record<GatewayId, boolean> };
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];
export type PixChargeView = {
  chargeId: string;
  amountCents: number;
  pixCode: string;
  status: "PENDING" | "PAID";
};