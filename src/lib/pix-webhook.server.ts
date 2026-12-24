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
    event: payload.event,
    status: payload.transaction?.status,
    payedAt: payload.transaction?.payedAt ?? null,
  };
}

const PAID_STATUSES = ["PAID", "PAYED", "COMPLETED", "APPROVED", "CONFIRMED"];
const isPaid = (status: string | undefined) => !!status && PAID_STATUSES.includes(status.toUpperCase());

function validDate(value: string | null | undefined, now: () => Date): string {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? now().toISOString() : new Date(time).toISOString();
}

/**
 * Decides what a token-authenticated notification records. The provider's own
 * answer wins when the status query works; when it is unavailable (rate limit,
 * outage), the notification's paid status is accepted so a confirmed payment
 * is never left pending. Returns null when nothing should be written.
 */
export function resolveWebhookOutcome(
  notification: { event?: string | undefined; status?: string | undefined; payedAt?: string | null | undefined },
  remote: { status: string; payedAt: string | null } | null,
  now: () => Date = () => new Date(),
): { status: string; paidAt: string | null } | null {
  if (remote) {
    return isPaid(remote.status)
      ? { status: "PAID", paidAt: validDate(remote.payedAt ?? notification.payedAt, now) }
      : { status: remote.status, paidAt: null };
  }
  const claimsPaid = isPaid(notification.status) || notification.event?.toUpperCase() === "TRANSACTION_PAID";
  return claimsPaid ? { status: "PAID", paidAt: validDate(notification.payedAt, now) } : null;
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