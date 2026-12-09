import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { isRegistrationLocked, REGISTRATION_ACCESS_KEY } from "./registration-access";

const OPTION_90_KEY = "option_90_blocked";
const CHRISTMAS_THEME_KEY = "christmas_theme_enabled";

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

export const getDepositOptionAvailability = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ option90Blocked: boolean; registrationLocked: boolean; christmasThemeEnabled: boolean; offline: boolean }> => {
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
    try {
      const { data, error } = await supabasePublic
        .from("app_settings")
        .select("key, value")
        .in("key", [OPTION_90_KEY, REGISTRATION_ACCESS_KEY, CHRISTMAS_THEME_KEY])
        .abortSignal(AbortSignal.timeout(4000));
      if (error) throw error;
      const values = new Map(data.map((setting) => [setting.key, setting.value]));
      return {
        option90Blocked: values.get(OPTION_90_KEY) === "true",
        registrationLocked: isRegistrationLocked(values.get(REGISTRATION_ACCESS_KEY)),
        christmasThemeEnabled: values.get(CHRISTMAS_THEME_KEY) === "true",
        offline: false,
      };
    } catch (error) {
      // Banco indisponível: mantém o site aberto com os valores padrão (cadastro liberado).
      console.error("app settings unavailable", error instanceof Error ? error.message : error);
      return { option90Blocked: false, registrationLocked: false, christmasThemeEnabled: false, offline: true };
    }
  },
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


export const setChristmasThemeEnabled = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ enabled: z.boolean(), token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ key: CHRISTMAS_THEME_KEY, value: data.enabled ? "true" : "false", updated_at: new Date().toISOString() });
    if (error) throw new Error("Falha ao salvar configuração");
    return { ok: true as const, christmasThemeEnabled: data.enabled };
  });

export const setRegistrationAccess = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ locked: z.boolean(), token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert({ key: REGISTRATION_ACCESS_KEY, value: data.locked ? "true" : "false", updated_at: new Date().toISOString() });
    if (error) throw new Error("Falha ao salvar configuração");
    return { ok: true as const, registrationLocked: data.locked };
  });
