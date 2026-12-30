const PREFIX = "bcrypto:admin-settings:";

function redisConfig() {
  const url = process.env["UPSTASH_REDIS_REST_URL"]?.replace(/\/+$/, "");
  const token = process.env["UPSTASH_REDIS_REST_TOKEN"];
  if (!url || !token) throw new Error("Armazenamento persistente não configurado");
  if (!url.startsWith("https://")) throw new Error("URL do armazenamento deve usar HTTPS");
  return { url, token };
}

async function execute(commands: unknown[][]): Promise<unknown[]> {
  const { url, token } = redisConfig();
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Falha no armazenamento de configurações (HTTP ${response.status})`);
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error("Resposta inválida do armazenamento de configurações");
  return payload.map((item) => {
    if (!item || typeof item !== "object" || !("result" in item)) {
      throw new Error("Falha ao executar comando no armazenamento de configurações");
    }
    if ("error" in item && item.error) throw new Error("Falha ao executar comando no armazenamento de configurações");
    return item.result;
  });
}

export async function readAdminSettings(keys: string[]): Promise<Map<string, string>> {
  if (keys.length === 0) return new Map();
  const results = await execute(keys.map((key) => ["GET", PREFIX + key]));
  const values = new Map<string, string>();
  keys.forEach((key, index) => {
    const value = results[index];
    if (typeof value === "string") values.set(key, value);
  });
  return values;
}

export async function writeAdminSettings(entries: Record<string, string>): Promise<void> {
  const commands = Object.entries(entries).map(([key, value]) => ["SET", PREFIX + key, value]);
  if (commands.length) await execute(commands);
}
