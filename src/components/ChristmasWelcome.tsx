import { useEffect, useState } from "react";

const welcomeLines = [
  "Ho ho ho! 🎅 Seja muito bem-vindo à BCRYPTO!",
  "É uma alegria ter você aqui! Prepare-se para conhecer nossa plataforma e escolher a opção que deseja acessar. Boas festas!",
];

export function ChristmasWelcome() {
  const [line, setLine] = useState(0);
  const [visible, setVisible] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = window.setTimeout(() => setStarted(true), reduced ? 0 : 500);
    return () => window.clearTimeout(start);
  }, []);

  useEffect(() => {
    if (!started) return;
    const full = welcomeLines[line] ?? "";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVisible(full.length);
      return;
    }
    if (visible >= full.length) {
      if (line === 0) {
        const next = window.setTimeout(() => { setLine(1); setVisible(0); }, 900);
        return () => window.clearTimeout(next);
      }
      return;
    }
    const timer = window.setTimeout(() => setVisible((value) => value + 1), line === 0 ? 34 : 22);
    return () => window.clearTimeout(timer);
  }, [started, line, visible]);

  return (
    <section className="xmas-welcome" aria-label="Mensagem de boas-vindas do Papai Noel">
      <div className="xmas-santa" aria-hidden="true">
        <svg className="xmas-santa-art" viewBox="0 0 220 250" role="img">
          <defs>
            <linearGradient id="santaCoat" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#b82b37" /><stop offset="1" stopColor="#64121e" />
            </linearGradient>
            <linearGradient id="santaHat" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d7444b" /><stop offset="1" stopColor="#851c29" />
            </linearGradient>
            <linearGradient id="santaFur" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffefa" /><stop offset="1" stopColor="#d9d5ca" />
            </linearGradient>
          </defs>
          <ellipse cx="109" cy="238" rx="76" ry="8" fill="#000" opacity=".25" />
          <path d="M43 238c2-46 17-72 48-82h38c31 10 46 36 48 82z" fill="url(#santaCoat)" stroke="#6f1720" strokeWidth="2"/>
          <path d="M91 159l18 22 19-22 12 79H79z" fill="#f4eee2"/>
          <path d="M105 178h9l9 60h-27z" fill="#b88b3d"/>
          <path d="M48 205c-13 2-22 12-25 25l22 8 20-22zM171 205c13 2 22 12 25 25l-22 8-20-22z" fill="url(#santaFur)"/>
          <path d="M71 95c0-36 17-60 42-60s42 24 42 60v39c-5 34-23 52-42 52s-37-18-42-52z" fill="#f0c49f"/>
          <path d="M69 100c-3-38 15-67 44-67 30 0 48 28 43 67-8-10-14-19-17-31-18 16-41 22-70 20z" fill="url(#santaHat)" stroke="#761923" strokeWidth="2"/>
          <path d="M65 95c20 7 58 4 94-8l4 17c-29 16-72 18-99 5z" fill="url(#santaFur)" stroke="#d5d0c4" strokeWidth="2"/>
          <circle cx="157" cy="36" r="13" fill="url(#santaFur)" stroke="#d5d0c4" strokeWidth="2"/>
          <path d="M74 112c-7 18-8 41 3 59 7 12 17 21 34 22 17-1 28-10 35-22 11-18 10-41 3-59-10 12-25 19-40 19s-29-7-35-19z" fill="#fffdf6" stroke="#e3ded3" strokeWidth="1.5"/>
          <path d="M91 116q8-7 16 0M123 116q8-7 16 0" fill="none" stroke="#57382e" strokeWidth="3" strokeLinecap="round"/>
          <ellipse cx="104" cy="126" rx="3" ry="4" fill="#33251f"/><ellipse cx="129" cy="126" rx="3" ry="4" fill="#33251f"/>
          <path d="M111 130q-8 7 0 11" fill="none" stroke="#c58b70" strokeWidth="2" strokeLinecap="round"/>
          <ellipse cx="91" cy="137" rx="9" ry="5" fill="#dc8b7e" opacity=".42"/><ellipse cx="142" cy="137" rx="9" ry="5" fill="#dc8b7e" opacity=".42"/>
          <path d="M101 146q12 12 25 0" fill="none" stroke="#9b3c3a" strokeWidth="3" strokeLinecap="round"/>
          <path d="M77 150c5 25 18 40 34 41 16-1 29-16 34-41-9 7-21 11-34 11s-25-4-34-11z" fill="#fffdf6"/>
          <path d="M83 165q27 13 56 0" fill="none" stroke="#e4dfd5" strokeWidth="2"/>
          <g className="xmas-wave-arm">
            <path d="M160 174c17-9 25-22 29-41l15 5c-1 27-13 48-34 60z" fill="url(#santaCoat)" stroke="#701923" strokeWidth="2"/>
            <path d="M184 137l4-12 19 5-3 13z" fill="url(#santaFur)" stroke="#d8d2c7" strokeWidth="1.5"/>
            <path d="M190 126c-1-8 2-15 7-18 4-2 7 1 6 5l-1 6c4-7 8-8 10-5 2 3-1 8-5 12 5-4 9-3 9 1 0 4-6 8-12 10-6 2-12-1-14-11z" fill="#efc39e" stroke="#bd8e73" strokeWidth="1.5" strokeLinejoin="round"/>
          </g>
          <path d="M57 190c-12 10-18 25-16 39" fill="none" stroke="#e4b85e" strokeWidth="2" opacity=".6"/>
          <circle cx="108" cy="204" r="4" fill="#d5aa58"/><circle cx="108" cy="224" r="4" fill="#d5aa58"/>
        </svg>
        <span className="xmas-santa-glow" />
      </div>
      <div className="xmas-dialog" role="status" aria-live="polite">
        <span className="xmas-dialog-kicker">UMA MENSAGEM ESPECIAL</span>
        <p>{started ? (welcomeLines[line] ?? "").slice(0, visible) : ""}<i className="xmas-type-cursor" aria-hidden="true" /></p>
        <span className="xmas-dialog-tail" aria-hidden="true" />
      </div>
    </section>
  );
}
