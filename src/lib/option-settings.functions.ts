import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { z } from "zod";
import { isRegistrationLocked, REGISTRATION_ACCESS_KEY } from "./registration-access";

const OPTION_90_KEY = "option_90_blocked";
const NEW_YEAR_THEME_KEY = "christmas_theme_enabled"; // Reuse the existing persisted setting; no duplicate key or migration.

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
  async (): Promise<{ option90Blocked: boolean; registrationLocked: boolean; newYearThemeEnabled: boolean; offline: boolean; themeOffline: boolean }> => {
    let newYearThemeEnabled = true;
    let themeOffline = false;
    try {
      const { readAdminSettings } = await import("./admin-settings-store.server");
      const theme = await readAdminSettings([NEW_YEAR_THEME_KEY]);
      newYearThemeEnabled = theme.get(NEW_YEAR_THEME_KEY) !== "false";
    } catch (error) {
      themeOffline = true;
      console.error("persistent theme settings unavailable", error instanceof Error ? error.message : error);
    }

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("app_settings")
        .select("key, value")
        .in("key", [OPTION_90_KEY, REGISTRATION_ACCESS_KEY])
        .abortSignal(AbortSignal.timeout(4000));
      if (error) throw error;
      const values = new Map(data.map((setting) => [setting.key, setting.value]));
      return {
        option90Blocked: values.get(OPTION_90_KEY) === "true",
        registrationLocked: isRegistrationLocked(values.get(REGISTRATION_ACCESS_KEY)),
        newYearThemeEnabled,
        offline: false,
        themeOffline,
      };
    } catch (error) {
      console.error("app settings unavailable", error instanceof Error ? error.message : error);
      return { option90Blocked: false, registrationLocked: false, newYearThemeEnabled, offline: true, themeOffline };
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


export const setNewYearThemeEnabled = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ enabled: z.boolean(), token: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.token);
    const { writeAdminSettings } = await import("./admin-settings-store.server");
    await writeAdminSettings({ [NEW_YEAR_THEME_KEY]: data.enabled ? "true" : "false" });
    return { ok: true as const, newYearThemeEnabled: data.enabled };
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
