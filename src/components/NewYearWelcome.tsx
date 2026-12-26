import { useEffect, useState, type CSSProperties } from "react";

const message = "Estamos chegando a um novo ciclo! Que venha um ano cheio de conquistas! ✨🥂";

function getNewYearCountdown() {
  const now = new Date();
  const target = new Date(now.getFullYear() + (now.getMonth() === 0 && now.getDate() === 1 ? 0 : now.getFullYear() < 2027 ? 2027 - now.getFullYear() : 1), 0, 1).getTime();
  const total = Math.max(0, target - now.getTime());
  const days = Math.floor(total / 86400000);
  const hours = Math.floor((total % 86400000) / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  return { days: String(days).padStart(2, "0"), hours: String(hours).padStart(2, "0"), minutes: String(minutes).padStart(2, "0"), seconds: String(seconds).padStart(2, "0") };
}

export function NewYearWelcome({ compact = false }: { compact?: boolean }) {
  const [visible, setVisible] = useState(0);
  const [remaining, setRemaining] = useState(() => getNewYearCountdown());

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(getNewYearCountdown()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setVisible(message.length); return; }
    const timer = window.setInterval(() => {
      setVisible((current) => current >= message.length ? message.length : current + 1);
    }, 28);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className={`newyear-welcome${compact ? " is-compact" : ""}`} aria-label="Mensagem de Ano-Novo">
      <div className="newyear-mascot" aria-hidden="true">
        <svg viewBox="0 0 220 250" role="img">
          <defs>
            <linearGradient id="ny-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1c6"/><stop offset=".48" stopColor="#d6ad59"/><stop offset="1" stopColor="#80521e"/></linearGradient>
            <linearGradient id="ny-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0d9"/><stop offset="1" stopColor="#d7a879"/></linearGradient>
            <linearGradient id="ny-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff4c9"/><stop offset=".5" stopColor="#e4bd69"/><stop offset="1" stopColor="#9a6828"/></linearGradient>
            <radialGradient id="ny-gloss"><stop offset="0" stopColor="#fff" stopOpacity=".75"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
          </defs>
          <ellipse cx="110" cy="237" rx="66" ry="8" fill="#000" opacity=".3"/>
          <path d="M49 235c3-48 25-70 61-70s58 22 61 70z" fill="url(#ny-body)" stroke="#805a28" strokeWidth="2"/>
          <path d="M93 169l17 19 17-19 10 66H83z" fill="#f9f4e9"/>
          <path d="M106 190h8l8 45h-24z" fill="#bd8d3f"/>
          <path d="M73 91c0-34 16-57 37-57s37 23 37 57v44c-4 31-19 48-37 48s-33-17-37-48z" fill="url(#ny-face)" stroke="#a87953" strokeWidth="1.5"/>
          <path d="M72 82l37-48 39 48-10 5H82z" fill="url(#ny-gold)" stroke="#a77b36" strokeWidth="2"/>
          <path d="M109 34l-8 18 9 8 10-8z" fill="#fff0b7"/>
          <circle cx="109" cy="28" r="8" fill="#fff2c5" stroke="#b98b43" strokeWidth="2"/>
          <path d="M66 92q43 15 87 0" fill="none" stroke="#fff0c1" strokeWidth="7" strokeLinecap="round"/>
          <ellipse cx="95" cy="119" rx="4" ry="5" fill="#39291f"/><ellipse cx="124" cy="119" rx="4" ry="5" fill="#39291f"/>
          <ellipse cx="84" cy="132" rx="10" ry="5" fill="#d98d7c" opacity=".35"/><ellipse cx="135" cy="132" rx="10" ry="5" fill="#d98d7c" opacity=".35"/>
          <path d="M99 143q11 10 22 0" fill="none" stroke="#96513f" strokeWidth="3" strokeLinecap="round"/>
          <path d="M53 190c-17-8-27-21-30-39l15-5c8 14 17 22 31 26z" fill="url(#ny-body)" stroke="#805a28" strokeWidth="2"/>
          <path d="M166 190c17-8 27-21 30-39l15 5c-2 20-14 37-34 48z" fill="url(#ny-body)" stroke="#805a28" strokeWidth="2"/>
          <g className="newyear-wave-arm">
            <path d="M177 157c10-13 13-27 12-42l15-1c6 23-1 45-17 62z" fill="url(#ny-body)" stroke="#805a28" strokeWidth="2"/>
            <path d="M187 116c-3-9 0-17 6-20 4-2 8 2 6 7l-1 5c5-6 10-6 12-2 2 4-3 9-7 12 6-3 10 0 8 5-2 5-9 8-16 7-5-1-8-6-8-14z" fill="url(#ny-face)" stroke="#b47e58" strokeWidth="1.5"/>
          </g>
          <ellipse cx="86" cy="75" rx="24" ry="15" fill="url(#ny-gloss)" opacity=".55"/>
          <circle cx="55" cy="76" r="3" fill="#ffe6a2"/><circle cx="166" cy="70" r="3" fill="#fff"/>
        </svg>
        <span className="newyear-mascot-glow"/>
      </div>
      <div className="newyear-message" role="status" aria-live="polite">
        <span>✨ UM NOVO CICLO COMEÇA</span>
        <p>{message.slice(0, visible)}{visible < message.length ? <i aria-hidden="true"/> : null}</p>
        <div className="newyear-countdown" aria-label="Contagem regressiva para o Ano-Novo">
          <span>FALTAM</span>
          <strong>{remaining.days}<small>d</small></strong>
          <strong>{remaining.hours}<small>h</small></strong>
          <strong>{remaining.minutes}<small>m</small></strong>
          <strong>{remaining.seconds}<small>s</small></strong>
        </div>
      </div>
    </section>
  );
}

export function NewYearEffects() {
  return (
    <div className="newyear-effects" aria-hidden="true">
      <span className="newyear-firework firework-one"/><span className="newyear-firework firework-two"/>
      {Array.from({ length: 18 }, (_, index) => <i key={index} style={{ "--particle-x": `${(index * 37) % 100}%`, "--particle-delay": `${(index % 7) * -0.8}s`, "--particle-size": `${2 + index % 3}px` } as CSSProperties}/>)}
    </div>
  );
}
