import { z } from "zod";

const id = z.string().min(1).max(200);
export const webhookSchema = z.object({
  event: z.string().max(100).optional(),
  token: z.string().max(500).optional(),
  webhookToken: z.string().max(500).optional(),
  transactionId: id.optional(),
  id: id.optional(),
  identifier: id.optional(),
  clientIdentifier: id.optional(),
  transaction: z.object({
    id: id,
    identifier: id.optional(),
    status: z.string().max(50).optional(),
    payedAt: z.string().max(100).nullable().optional(),
  }).optional(),
});

export function parseWebhook(input: unknown) {
  const payload = webhookSchema.parse(input);
  return {
    transactionId: payload.transaction?.id ?? payload.transactionId ?? payload.id,
    identifier: payload.transaction?.identifier ?? payload.clientIdentifier ?? payload.identifier,
    token: payload.token ?? payload.webhookToken,
  };
}

export function validWebhookToken(expected: string | null, supplied: string | undefined): boolean {
  if (!expected || !supplied) return false;
  // Compare the full stored credential without early-exit content comparison.
  const left = new TextEncoder().encode(expected);
  const right = new TextEncoder().encode(supplied);
  let difference = left.length ^ right.length;
  for (let i = 0; i < left.length; i++) difference |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return difference === 0;
}