import { Link } from "@tanstack/react-router";

export function RegistrationLockScreen() {
  return (
    <section className="access-locked" aria-labelledby="access-locked-title">
      <div className="access-locked-glow" aria-hidden="true" />
      <div className="access-locked-content">
        <svg className="access-lock" viewBox="0 0 260 300" role="img" aria-label="Cadeado dourado fechado">
          <defs>
            <linearGradient id="access-lock-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8a5a12" />
              <stop offset=".22" stopColor="#fff0a6" />
              <stop offset=".48" stopColor="#d9a928" />
              <stop offset=".72" stopColor="#fff3b0" />
              <stop offset="1" stopColor="#7a4b0b" />
            </linearGradient>
            <linearGradient id="access-lock-body-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7a4b0b" />
              <stop offset=".18" stopColor="#f7dc78" />
              <stop offset=".42" stopColor="#b67b14" />
              <stop offset=".68" stopColor="#fbe796" />
              <stop offset="1" stopColor="#754509" />
            </linearGradient>
            <linearGradient id="access-lock-shine-metal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset=".5" stopColor="#fff" stopOpacity=".72" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="access-lock-body-clip">
              <rect x="38" y="120" width="184" height="150" rx="32" />
            </clipPath>
            <filter id="access-lock-shadow" x="-60%" y="-60%" width="220%" height="240%">
              <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity=".7" />
              <feDropShadow dx="0" dy="0" stdDeviation="8" floodColor="#d9a928" floodOpacity=".24" />
            </filter>
          </defs>
          <g filter="url(#access-lock-shadow)">
            <g className="access-lock-shackle">
              <path d="M78 133V82a52 52 0 0 1 104 0v51" fill="none" stroke="#5c380a" strokeWidth="30" strokeLinecap="round" />
              <path d="M78 133V82a52 52 0 0 1 104 0v51" fill="none" stroke="url(#access-lock-metal)" strokeWidth="22" strokeLinecap="round" />
              <path d="M84 126V82a46 46 0 0 1 83-27" fill="none" stroke="#fff3b0" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
            </g>
            <g className="access-lock-body">
              <rect x="38" y="120" width="184" height="150" rx="32" fill="url(#access-lock-body-metal)" stroke="#ffeaa0" strokeOpacity=".62" strokeWidth="2" />
              <rect x="48" y="130" width="164" height="130" rx="24" fill="none" stroke="#5c380a" strokeOpacity=".34" strokeWidth="2" />
              <path d="M61 151c0-8 7-15 15-15h108" fill="none" stroke="#fff7cf" strokeOpacity=".54" strokeWidth="4" strokeLinecap="round" />
              <g clipPath="url(#access-lock-body-clip)">
                <rect className="access-lock-shine" x="-80" y="105" width="62" height="180" transform="skewX(-18)" fill="url(#access-lock-shine-metal)" />
              </g>
              <circle cx="130" cy="184" r="18" fill="#3c2508" />
              <circle cx="126" cy="179" r="7" fill="#735017" />
              <path d="M121 196h18l8 37h-34z" fill="#3c2508" />
              <path d="M124 198h5l-5 30h-7z" fill="#8a5a12" opacity=".45" />
            </g>
          </g>
        </svg>
        <h1 id="access-locked-title">Acesso trancado</h1>
        <p>Os cadastros estão fechados no momento.</p>
      </div>
      <Link className="bco-adm-link" to="/admin">adm</Link>
    </section>
  );
}
