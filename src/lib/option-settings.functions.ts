import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const OPTION_90_KEY = "option_90_blocked";

async function assertAdmin(token?: string) {
  const { verifyAdminToken } = await import("./admin-token.server");
  if (verifyAdminToken(token)) return;
  const session = await useSession<{ authenticated?: boolean }>({
    password: process.env["ADMIN_SESSION_SECRET"]!,
    name: "crypto-admin",
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  });
  if (!session.data.authenticated) throw new Error("Unauthorized");
}

async function readOption90Blocked(): Promise<boolean> {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const supabasePublic = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data } = await supabasePublic.from("app_settings").select("value").eq("key", OPTION_90_KEY).maybeSingle();
  return data?.value === "true";
}

export const getDepositOptionAvailability = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ option90Blocked: boolean }> => ({ option90Blocked: await readOption90Blocked() }),
);

export const setDepositOptionBlocked = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ blocked: z.boolean(), token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ key: OPTION_90_KEY, value: data.blocked ? "true" : "false", updated_at: new Date().toISOString() });
    if (error) throw new Error("Falha ao salvar configuração");
    return { ok: true as const, option90Blocked: data.blocked };
  });
