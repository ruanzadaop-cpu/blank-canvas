import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { ADMIN_LOCAL_KEY, ADMIN_TOKEN_KEY, loginAdmin } from "../lib/admin-auth.functions";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Login administrativo | Crypto" },
      { name: "description", content: "Acesso reservado ao painel administrativo Crypto." },
      { property: "og:title", content: "Login administrativo | Crypto" },
      { property: "og:description", content: "Acesso reservado ao painel administrativo Crypto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const login = useServerFn(loginAdmin);
  const navigate = useNavigate({ from: "/admin/" });

  useEffect(() => {
    if (window.localStorage.getItem(ADMIN_LOCAL_KEY) === "1") {
      void navigate({ to: "/admin/dashboard", replace: true });
    }
  }, [navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(false);
    const values = new FormData(event.currentTarget);
    try {
      const result = await login({ data: {
        username: String(values.get("username") ?? "").trim(),
        password: String(values.get("password") ?? "").trim(),
      } });
      if (!result.ok) {
        setError(true);
        return;
      }
      window.localStorage.setItem(ADMIN_LOCAL_KEY, "1");
      window.localStorage.setItem(ADMIN_TOKEN_KEY, result.token);
      await navigate({ to: "/admin/dashboard", replace: true });
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-modal" aria-labelledby="admin-login-title">
        <Link className="admin-login-close" to="/" aria-label="Voltar"><X /></Link>
        <div className="admin-login-emblem">B</div>
        <span className="admin-login-kicker">ACESSO RESTRITO</span>
        <h1 id="admin-login-title">Painel ADM</h1>
        <form onSubmit={submit}>
          <label>Login<input name="username" required autoComplete="username" /></label>
          <label>Senha<input name="password" type="password" required autoComplete="current-password" /></label>
          {error && <p>Usuário ou senha incorretos.</p>}
          <button type="submit" disabled={submitting}>{submitting ? "VERIFICANDO..." : "ENTRAR"}</button>
        </form>
      </section>
    </main>
  );
}