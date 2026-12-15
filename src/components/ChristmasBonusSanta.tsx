import { useEffect, useState } from "react";

const CLOCK_KEY = "bcrypto-christmas-clock-deadline-v1";
const CYCLE_MS = 10 * 60 * 1000;

export function ChristmasBonusSanta() {
  const [remaining, setRemaining] = useState(CYCLE_MS);
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const readDeadline = () => {
      const now = Date.now();
      const saved = Number(window.localStorage.getItem(CLOCK_KEY));
      const deadline = Number.isFinite(saved) && saved > now ? saved : now + CYCLE_MS;
      if (deadline !== saved) window.localStorage.setItem(CLOCK_KEY, String(deadline));
      return deadline;
    };

    let deadline = readDeadline();
    const update = () => {
      const now = Date.now();
      if (deadline <= now) {
        deadline = now + CYCLE_MS;
        window.localStorage.setItem(CLOCK_KEY, String(deadline));
      }
      setRemaining(Math.max(0, deadline - now));
    };

    update();
    const interval = window.setInterval(update, 250);
    const onStorage = (event: StorageEvent) => {
      if (event.key === CLOCK_KEY) {
        deadline = readDeadline();
        update();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    const section = document.querySelector<HTMLElement>(".lx-bonus");
    const button = section?.querySelector<HTMLElement>(".lx-bonus .lx-button");
    if (!section || !button) return;

    const measure = () => {
      const sectionRect = section.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      setTop(buttonRect.bottom - sectionRect.top + 24);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    observer.observe(button);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const seconds = Math.ceil(remaining / 1000);
  const minutesText = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secondsText = String(seconds % 60).padStart(2, "0");

  return (
    <aside
      className="xmas-bonus-santa"
      aria-label="Papai Noel e relógio natalino"
      style={{ top: top === null ? "-9999px" : `${top}px`, visibility: top === null ? "hidden" : "visible" }}
    >
      <div className="xmas-bonus-snow" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <i key={index} style={{ left: `${(index * 37 + 9) % 100}%`, animationDelay: `${-(index % 6) * 0.8}s`, animationDuration: `${5 + (index % 5)}s` }} />
        ))}
      </div>

      <div className="xmas-bonus-santa-art" aria-hidden="true">
        <svg viewBox="0 0 180 230" role="img">
          <defs>
            <linearGradient id="bonusSantaRed" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d9474e" /><stop offset="1" stopColor="#791c29" />
            </linearGradient>
            <linearGradient id="bonusSantaFur" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffefa" /><stop offset="1" stopColor="#d9d3c7" />
            </linearGradient>
            <linearGradient id="bonusSantaGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff0b5" /><stop offset=".5" stopColor="#d6a94f" /><stop offset="1" stopColor="#8d6225" />
            </linearGradient>
          </defs>
          <ellipse cx="88" cy="218" rx="61" ry="7" fill="#000" opacity=".35" />
          <path d="M36 215c3-40 18-62 52-70h20c34 8 49 30 52 70z" fill="url(#bonusSantaRed)" stroke="#5e1720" strokeWidth="2" />
          <path d="M78 146l10 14 11-14 12 69H67z" fill="url(#bonusSantaFur)" />
          <path d="M87 160h5l8 55H81z" fill="url(#bonusSantaGold)" />
          <path d="M40 171c-14 7-20 20-18 35l20 6 19-25zM145 171c14 7 20 20 18 35l-20 6-19-25z" fill="url(#bonusSantaFur)" />
          <path d="M53 89c0-35 15-56 37-56s37 21 37 56v35c-5 29-20 43-37 43s-32-14-37-43z" fill="#efc29d" />
          <path d="M50 91c-2-37 14-65 40-65 27 0 43 27 39 65-9-8-15-18-17-29-15 13-36 19-61 18z" fill="url(#bonusSantaRed)" stroke="#671923" strokeWidth="2" />
          <path d="M47 86c23 8 58 5 86-7l4 17c-27 15-67 17-91 5z" fill="url(#bonusSantaFur)" stroke="#d8d2c6" strokeWidth="2" />
          <circle cx="130" cy="27" r="12" fill="url(#bonusSantaFur)" stroke="#d8d2c6" strokeWidth="2" />
          <path d="M55 105c-6 17-5 37 5 52 8 12 18 18 32 19 14-1 24-7 32-19 10-15 11-35 5-52-9 10-22 16-37 16s-28-6-37-16z" fill="#fffdf7" stroke="#e2ddd2" />
          <path d="M69 108q7-6 14 0M96 108q7-6 14 0" fill="none" stroke="#56382e" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="78" cy="117" rx="2.8" ry="3.5" fill="#2c211c" /><ellipse cx="103" cy="117" rx="2.8" ry="3.5" fill="#2c211c" />
          <path d="M88 120q-7 6 0 10" fill="none" stroke="#bd8067" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="66" cy="128" rx="8" ry="4" fill="#d98578" opacity=".4" /><ellipse cx="115" cy="128" rx="8" ry="4" fill="#d98578" opacity=".4" />
          <path d="M78 135q13 13 26 0" fill="none" stroke="#963d3a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M67 146q20 13 48 0" fill="none" stroke="#e6e0d5" strokeWidth="3" />
          <g className="xmas-bonus-wave">
            <path d="M145 174c9-14 14-28 12-42l-3-17 13-3 7 21c5 17-2 36-15 49z" fill="url(#bonusSantaRed)" stroke="#681923" strokeWidth="2" />
            <path d="M152 119l15-4 6 10-16 6z" fill="url(#bonusSantaFur)" />
            <path d="M163 116c-3-9 0-17 7-21 6-3 11 0 10 6-1 5-5 7-8 10l7-3c5-2 8 2 5 6-5 7-15 11-21 9z" fill="#efc29d" stroke="#c58e72" strokeWidth="1.5" />
          </g>
          <path d="M24 211q-7-1-9 5 8 6 17 0zM160 211q7-1 9 5-8 6-17 0z" fill="url(#bonusSantaFur)" />
        </svg>
        <span className="xmas-bonus-santa-glow" />
      </div>

      <div className="xmas-bonus-panel">
        <span className="xmas-bonus-eyebrow">✦ UMA MENSAGEM DO PAPAI NOEL ✦</span>
        <p>Ho ho ho! 🎅 O clima de Natal chegou à BCRYPTO. Confira as opções disponíveis e aproveite esta temporada especial!</p>
        <div className="xmas-bonus-clock">
          <div className="xmas-bonus-clock-face" aria-label={`${minutesText} minutos e ${secondsText} segundos`}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <defs><linearGradient id="bonusClockGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b5" /><stop offset=".5" stopColor="#d6a94f" /><stop offset="1" stopColor="#8d6225" /></linearGradient></defs>
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(224,190,119,.2)" strokeWidth="3" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="url(#bonusClockGold)" strokeWidth="3" strokeLinecap="round" strokeDasharray="276.46" strokeDashoffset={276.46 * (1 - remaining / CYCLE_MS)} transform="rotate(-90 50 50)" />
              <circle cx="50" cy="50" r="36" fill="#080b08" stroke="rgba(224,190,119,.32)" strokeWidth="1" />
            </svg>
            <strong>{minutesText}:{secondsText}</strong>
          </div>
          <div className="xmas-bonus-clock-copy">
            <span>RELÓGIO NATALINO</span>
            <small>Ciclo ilustrativo de 10 minutos</small>
            <small>Reinicia automaticamente ao chegar a zero.</small>
          </div>
        </div>
      </div>
    </aside>
  );
}
