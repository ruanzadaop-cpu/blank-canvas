import { createHmac, timingSafeEqual } from "node:crypto";
import { GATEWAY_IDS, type GatewayId, type PixChargeView } from "./pix-types";

// Used only while the database is unreachable: the charge id itself carries the
// gateway and transaction, signed so status polling needs no stored row.
const PREFIX = "off";

function secret() {
  const s = process.env["ADMIN_SESSION_SECRET"];
  if (!s) throw new Error("Configuração de pagamento ausente.");
  return s;
}

function sign(body: string) {
  return createHmac("sha256", secret()).update(`pix-offline:${body}`).digest("hex").slice(0, 32);
}

export function signOfflineChargeId(gateway: GatewayId, transactionId: string): string {
  const body = `${PREFIX}.${gateway}.${Buffer.from(transactionId, "utf8").toString("base64url")}`;
  return `${body}.${sign(body)}`;
}

export function readOfflineChargeId(id: string): { gateway: GatewayId; transactionId: string } | null {
  const parts = id.split(".");
  if (parts.length !== 4 || parts[0] !== PREFIX) return null;
  const [, gateway, encoded, sig] = parts as [string, string, string, string];
  if (!(GATEWAY_IDS as readonly string[]).includes(gateway) || !encoded) return null;
  const expected = sign(`${PREFIX}.${gateway}.${encoded}`);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return { gateway: gateway as GatewayId, transactionId: Buffer.from(encoded, "base64url").toString("utf8") };
}

type Entry = { fingerprint: string; at: number; result: Promise<PixChargeView> };
const inFlight = new Map<string, Entry>();
const TTL_MS = 10 * 60 * 1000;

/** Best-effort, per-server duplicate protection for the same checkout attempt. */
export function runOfflineCheckoutOnce(requestId: string, fingerprint: string, create: () => Promise<PixChargeView>): Promise<PixChargeView> {
  const now = Date.now();
  for (const [key, entry] of inFlight) if (now - entry.at > TTL_MS) inFlight.delete(key);
  const existing = inFlight.get(requestId);
  if (existing) {
    if (existing.fingerprint !== fingerprint) return Promise.reject(new Error("Dados da tentativa de pagamento inválidos."));
    return existing.result;
  }
  const result = create();
  inFlight.set(requestId, { fingerprint, at: now, result });
  // A failed attempt stays recorded: the provider may already have created it.
  result.catch(() => undefined);
  return result;
}
