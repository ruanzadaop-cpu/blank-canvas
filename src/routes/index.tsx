import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { depositOptions, securityItems, testimonials } from "../lib/crypto-content";
import { PixCheckout } from "../components/PixCheckout";
import { ADMIN_TOKEN_KEY, verifyAdminAccess } from "../lib/admin-auth.functions";
import { getDepositOptionAvailability } from "../lib/option-settings.functions";
import { playUiSound } from "../lib/ui-sounds";
import coinImage from "../assets/bcrypto-coin.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Crypto | Multiplique seu depósito" },
      { name: "description", content: "Plataforma de depósitos e retornos com experiência segura e transparente." },
      { property: "og:title", content: "Crypto | Multiplique seu depósito" },
      { property: "og:description", content: "Escolha seu depósito e acompanhe seu retorno pela plataforma Crypto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const particles = [
  [3, 18, 7, 0], [15, 74, 14, 2], [28, 91, 10, 5], [69, 22, 8, 3],
  [86, 61, 13, 1], [62, 84, 11, 6], [43, 46, 6, 4], [96, 38, 7, 7],
] as const;


function Index() {
  const [stage, setStage] = useState<"signup" | "leaving" | "warp" | "bonus" | "main">("signup");
  const [name, setName] = useState("");
  const [registeredName, setRegisteredName] = useState("");
  const [selected, setSelected] = useState(4);
  const [checkoutIndex, setCheckoutIndex] = useState<number | null>(null);
  const [option90Blocked, setOption90Blocked] = useState(false);
  const [registrationLocked, setRegistrationLocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [adminOpening, setAdminOpening] = useState(false);
  const [accessError, setAccessError] = useState("");
  const [christmasThemeEnabled, setChristmasThemeEnabled] = useState(false);
  const checkAccess = useServerFn(getDepositOptionAvailability);
  const navigate = useNavigate();
  const initial = useMemo(() => registeredName.trim().charAt(0).toUpperCase() || "R", [registeredName]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      getDepositOptionAvailability()
        .then((r) => {
          if (cancelled) return;
          setOption90Blocked(r.option90Blocked);
          setRegistrationLocked(r.registrationLocked);
          setChristmasThemeEnabled(r.christmasThemeEnabled);
        })
        .catch(() => { /* mantém o estado atual */ });
    };
    load();
    const id = setInterval(load, 4000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest("button, a");
      if (!el) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") { playUiSound("error"); return; }
      playUiSound("click");
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) { playUiSound("error"); document.querySelector(".bco-field")?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 280 }); return; }
    if (stage !== "signup" || submitting || registrationLocked) return;
    setSubmitting(true);
    setAccessError("");
    try {
      const access = await checkAccess();
      if (access.registrationLocked) {
        setRegistrationLocked(true);
        playUiSound("error");
        return;
      }
      playUiSound("confirm");
      setRegisteredName(cleanName);
      setStage("leaving");
      setTimeout(() => { setStage("warp"); window.scrollTo({ top: 0 }); }, 380);
      setTimeout(() => setStage("bonus"), 1250);
    } catch {
      setAccessError("Não foi possível verificar o acesso. Tente novamente.");
      playUiSound("error");
    } finally {
      setSubmitting(false);
    }
  }

  function showValues() {
    playUiSound("confirm");
    setStage("main");
    window.scrollTo({ top: 0 });
  }

  async function openAdmin() {
    if (adminOpening) return;
    setAdminOpening(true);
    try {
      const token = window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined;
      const access = await verifyAdminAccess({ data: { token } });
      await navigate({ to: access.authenticated ? "/admin/dashboard" : "/admin" });
    } catch {
      await navigate({ to: "/admin" });
    } finally {
      setAdminOpening(false);
    }
  }

  return (
    <main className={`crypto-page${christmasThemeEnabled ? " christmas-theme" : ""}`}>
      <div className="crypto-grid" aria-hidden="true" />
      <div className="crypto-aurora" aria-hidden="true" />
      {christmasThemeEnabled ? (
        <>
          <div className="christmas-top-art" aria-hidden="true" />
          <div className="christmas-bottom-art" aria-hidden="true" />
        </>
      ) : null}
      <div className="particles" aria-hidden="true">
        {particles.map(([left, top, size, delay], index) => (
          <i key={index} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${delay}s` }} />
        ))}
      </div>

      {christmasThemeEnabled ? (
        <div className="christmas-snow" aria-hidden="true">
          {Array.from({ length: 58 }, (_, index) => (
            <i
              key={index}
              className={index % 9 === 0 ? "is-gold" : index % 4 === 0 ? "is-distant" : ""}
              style={{
                left: `${(index * 37 + 11) % 100}%`,
                width: 3 + (index % 5),
                height: 3 + (index % 5),
                animationDelay: `${-((index * 13) % 17)}s`,
                animationDuration: `${9 + (index % 13)}s`,
                filter: index % 4 === 0 ? "blur(1.2px)" : "none",
                opacity: 0.35 + ((index * 7) % 6) / 10,
              }}
            />
          ))}
        </div>
      ) : null}

      {stage === "warp" ? (
        <section className="lx-warp" aria-live="polite">
          <div className="lx-warp-glow" aria-hidden="true" />
          <div className="lx-warp-particles" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ transform: `rotate(${i * (360 / 14)}deg)`, animationDelay: `${(i % 5) * 40}ms` }} />
            ))}
          </div>
          <p className="lx-warp-hello">Olá, <strong>{registeredName}</strong></p>
        </section>
      ) : stage === "signup" || stage === "leaving" ? (
        <section className={`bco-signup${stage === "leaving" ? " bco-leaving" : ""}`} aria-labelledby="signup-title">
          <div className="bco-intro-flare" aria-hidden="true" /><div className="bco-intro-beam" aria-hidden="true" />
          <div className="bco-topbar">
            <div className="bco-mini-brand" aria-label="Bcrypto"><BrandLogo /><strong>BCRYPTO</strong></div>
            <button className="bco-flag" type="button" aria-label="Abrir área administrativa" title="Área administrativa" onClick={openAdmin} disabled={adminOpening}>
              <svg viewBox="0 0 28 20" role="img" aria-label="Bandeira do Brasil"><rect width="28" height="20" rx="3" fill="#009b3a" /><path d="M14 2.5 25.5 10 14 17.5 2.5 10z" fill="#fedf00" /><circle cx="14" cy="10" r="4.4" fill="#002776" /><path d="M9.8 9.2c2.8-.6 5.8-.2 8.3 1.1" stroke="#fff" strokeWidth=".8" fill="none" /></svg>
            </button>
          </div>
          <div className="bco-coin-wrap" aria-hidden="true">
            <div className="bco-coin-halo" />
            <div className="bco-coin3d"><div className="bco-coin-spin">
              {[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((z) => <img key={z} className={`bco-coin bco-layer${Math.abs(z) === 5 ? " is-face" : ""}`} src={coinImage} width={816} height={816} alt="" style={{ transform: `translateZ(${z * 1.1}px)${z < 0 ? " rotateY(180deg)" : ""}` }} />)}
              <span className="bco-coin-sheen" />
              {christmasThemeEnabled ? <span className="bco-coin-hat" aria-hidden="true" /> : null}
            </div></div>
            <div className="bco-coin-light" />
            {particles.map(([left, top, size, delay], i) => <i key={i} className="bco-spark" style={{ left: `${left}%`, top: `${top}%`, width: size / 2 + 2, height: size / 2 + 2, animationDelay: `${delay * 0.4}s` }} />)}
          </div>
          <h1 id="signup-title" className="bco-title">BCRYPTO</h1>
          {registrationLocked ? (
            <p className="bco-locked-message" role="status">Acesso trancado</p>
          ) : (
            <>
              <p className="bco-sub">Bem-vindo. Cadastre seu nome para acessar a plataforma e escolher seu depósito.</p>
              <form className="bco-card" onSubmit={handleSubmit}>
                <p className="bco-card-label">CADASTRE-SE</p>
                <label className="sr-only" htmlFor="full-name">Seu nome</label>
                <div className="bco-field"><UserRound aria-hidden="true" /><input id="full-name" value={name} onChange={(event) => { setName(event.target.value); setAccessError(""); }} placeholder="Seu nome" autoComplete="name" /></div>
                <button className={`bco-button${name.trim() ? " is-ready" : ""}`} type="submit" disabled={submitting}><span>CONTINUAR</span><ArrowRight aria-hidden="true" /></button>
                {accessError ? <p className="bco-access-error" role="alert">{accessError}</p> : null}
                <div className="bco-trust"><span><ShieldCheck />Seguro</span><span><LockKeyhole />Criptografado</span></div>
              </form>
            </>
          )}
          <div className="bco-floor" aria-hidden="true" />
          <div className="bco-embers" aria-hidden="true">
            {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 41 + 7) % 100}%`, width: 2 + (i % 4), height: 2 + (i % 4), animationDuration: `${6 + (i % 5) * 1.3}s`, animationDelay: `${-(i * 0.7)}s`, ["--dx" as string]: `${((i % 7) - 3) * 9}px` }} />)}
          </div>
        </section>
      ) : stage === "bonus" ? (
        <section className="lx-screen lx-bonus" aria-labelledby="bonus-title">
          <div className="lx-bonus-mark" aria-hidden="true"><BrandLogo /></div>
          <h1 id="bonus-title" className="lx-bonus-title">RECEBA SEU<br /><em>BÔNUS</em> DE<br />IMEDIATO</h1>
          <div className="lx-meter">
            <div className="lx-meter-row"><span>16.683 DEPOSITANTES</span><strong>83%</strong></div>
            <div className="lx-meter-bar"><i /></div>
          </div>
          <button type="button" className="lx-button lx-ready" onClick={showValues}>VER VALORES</button>
        </section>
      ) : (
        <div className="content-shell lx-main lx-premium">
          <header className="profile-pill">
            <span className="avatar">{initial}</span>
            <span><small>OLÁ,</small><strong>{registeredName}</strong></span>
          </header>

          <section className="promise-card">
            <h1>Multiplique seu depósito</h1>
            <p>RECEBA O VALOR DO RETORNO EM ATÉ 1 MINUTO.</p>
          </section>

          <section className="deposit-section" aria-labelledby="deposit-title">
            <h2 id="deposit-title">ESCOLHA O VALOR DE <em>DEPÓSITO</em></h2>
            <div className="gold-dash" />
            <div className="deposit-list">
              {depositOptions.map((option, index) => {
                const blocked = index === 0 && option90Blocked;
                return (
                  <button
                    key={option.deposit}
                    style={{ animationDelay: `${120 + index * 70}ms` }}
                    type="button"
                    aria-pressed={selected === index}
                    aria-disabled={blocked}
                    disabled={blocked}
                    className={`deposit-option ${option.featured || selected === index ? "featured" : ""}${blocked ? " blocked" : ""}`}
                    onClick={() => { if (blocked) return; setSelected(index); setCheckoutIndex(index); }}
                  >
                    <strong>
                      {option.deposit}
                      {blocked ? <em className="deposit-option-note">ESGOTADO</em> : null}
                    </strong>
                    <span>RETORNO</span><strong>{option.returnValue}</strong>
                  </button>
                );
              })}
            </div>
          </section>

          {checkoutIndex !== null && depositOptions[checkoutIndex] ? (
            <PixCheckout
              option={depositOptions[checkoutIndex]}
              defaultName={registeredName}
              onClose={() => setCheckoutIndex(null)}
            />
          ) : null}

          <section className="reviews-section" aria-labelledby="reviews-title">
            <h2 id="reviews-title">QUEM JÁ RECEBEU NA PLATAFORMA</h2>
            <p className="review-count">+ 283 MIL AVALIAÇÕES POSITIVAS</p>
            <div className="review-list">
              {testimonials.map((testimonial) => (
                <article className="review-card" key={testimonial.name}>
                  <div className="verified"><ShieldCheck /> VERIFICADO</div>
                  <div className="review-heading"><h3>{testimonial.name}</h3><span aria-label="5 estrelas">★★★★★</span></div>
                  <p>{testimonial.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="security-card" aria-labelledby="security-title">
            <h2 id="security-title">SEGURANÇA &amp; CONFIANÇA</h2>
            <p>Nossa plataforma foi desenvolvida para oferecer uma experiência segura, transparente e confiável do início ao fim.</p>
            <ul>{securityItems.map((item) => <li key={item}><Check /> <strong>{item}</strong></li>)}</ul>
            <strong className="security-final">Sua confiança é nossa prioridade.</strong>
          </section>
          <Link className="adm-trigger" to="/admin">ADM</Link>
        </div>
      )}
    </main>
  );
}

function BrandLogo() {
  return (
    <svg className="lx-logo" viewBox="0 0 100 110" aria-hidden="true">
      <defs>
        <linearGradient id="lxg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b0" /><stop offset=".45" stopColor="#e8b93a" /><stop offset="1" stopColor="#8a5a12" />
        </linearGradient>
      </defs>
      <path fill="url(#lxg)" d="M22 8h36c16 0 26 9 26 22 0 8-4 14-11 18 10 3 16 11 16 21 0 16-12 28-30 28H22l12-14h24c8 0 13-5 13-12s-5-12-13-12H40l10-13h6c7 0 11-4 11-10s-4-10-11-10H38v58L22 97z" />
      <path fill="#5a3a0a" opacity=".45" d="M38 18v58l-16 21V8z" />
    </svg>
  );
}
