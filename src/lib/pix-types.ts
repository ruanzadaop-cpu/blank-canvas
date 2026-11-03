export const PIX_KEY_TYPES = ["CPF", "TELEFONE", "EMAIL", "ALEATORIA"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];
export type PixChargeView = {
  chargeId: string;
  amountCents: number;
  pixCode: string;
  status: "PENDING" | "PAID";
};