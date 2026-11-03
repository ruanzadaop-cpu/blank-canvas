import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";

type AdminSession = { authenticated?: boolean };

export const ADMIN_LOCAL_KEY = "crypto-admin-auth";
export const ADMIN_TOKEN_KEY = "crypto-admin-token";

const ADMIN_USERNAME = "Ruan";
const ADMIN_PASSWORD = "ruan1234";

function sessionConfig() {
  return {
    password: process.env["ADMIN_SESSION_SECRET"]!,
    name: "crypto-admin",
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  };
}

function safeMatch(input: string, expected: string) {
  const inputHash = createHash("sha256").update(input, "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(inputHash, expectedHash);
}

export const loginAdmin = createServerFn({ method: "POST" })
  .inputValidator((data: { username: string; password: string }) => data)
  .handler(async ({ data }) => {
    const submittedUsername = data.username.trim();
    const submittedPassword = data.password.trim();

    if (!safeMatch(submittedUsername, ADMIN_USERNAME) || !safeMatch(submittedPassword, ADMIN_PASSWORD)) {
      return { ok: false as const };
    }

    const session = await useSession<AdminSession>(sessionConfig());
    await session.update({ authenticated: true });
    return { ok: true as const, token: (await import("./admin-token.server")).signAdminToken() };
  });

export const requireAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  if (!session.data.authenticated) throw redirect({ to: "/admin" });
  return { authenticated: true as const };
});

export const getAdminStatus = createServerFn({ method: "GET" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  return { authenticated: session.data.authenticated === true };
});

export const verifyAdminAccess = createServerFn({ method: "POST" })
  .inputValidator((data: { token?: string | undefined }) => data ?? {})
  .handler(async ({ data }) => {
    const { verifyAdminToken } = await import("./admin-token.server");
    if (verifyAdminToken(data.token)) return { authenticated: true as const };
    const session = await useSession<AdminSession>(sessionConfig());
    return { authenticated: session.data.authenticated === true };
  });

export const logoutAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  await session.clear();
  return { ok: true as const };
});