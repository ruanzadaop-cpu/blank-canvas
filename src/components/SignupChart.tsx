import { useId } from "react";

/** Decorative brand illustration, not market prices or investment results. */
export function SignupChart() {
  const id = useId();
  const areaId = `${id}-area`;
  const line = "M12 166 C28 162 35 157 49 158 S68 164 80 160 S109 148 122 146 S143 143 156 146 S171 145 183 136 S199 129 211 128 S225 127 237 119 S266 99 280 92 S323 67 344 42";
  const candles = Array.from({ length: 36 }, (_, index) => {
    const x = 14 + index * 9.3;
    const base = 164 - index * 3.15;
    const top = base + ([0, -5, -2, 4, -8, 1][index % 6] ?? 0);
    const height = [7, 11, 8, 6, 14][index % 5] ?? 7;
    return { x, top, height };
  });

  return (
    <div className="signup-market">
      <div className="signup-market-heading" aria-hidden="true">
        <span className="signup-market-emblem">₿</span>
        <span>BCRYPTO</span>
        <svg viewBox="0 0 24 24" className="signup-market-trend"><path d="m3 17 6-6 4 4 8-11M15 4h6v6" /></svg>
      </div>
      <svg className="signup-market-chart" viewBox="0 0 356 188" role="img" aria-label="Gráfico ilustrativo da Bcrypto, sem dados de cotação">
        <defs>
          <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="signup-chart-fill-top" />
            <stop offset="100%" className="signup-chart-fill-bottom" />
          </linearGradient>
        </defs>
        <g className="signup-chart-grid">
          {[32, 76, 120, 164].map((y) => <path key={y} d={`M0 ${y}H356`} />)}
          {[12, 67, 122, 177, 232, 287, 344].map((x) => <path key={x} d={`M${x} 12V176`} />)}
        </g>
        <g className="signup-chart-candles">
          {candles.map(({ x, top, height }, index) => <g key={index}><path d={`M${x} ${top - 5}v${height + 10}`} /><path className="signup-chart-candle-bodies" d={`M${x} ${top}v${height}`} /></g>)}
        </g>
        <path className="signup-chart-area" d={`${line} L344 180H12Z`} fill={`url(#${areaId})`} />
        <path className="signup-chart-glow" d={line} />
        <path className="signup-chart-line" pathLength="1" d={line} />
        <circle className="signup-chart-point-halo" cx="344" cy="42" r="8" />
        <circle className="signup-chart-point" cx="344" cy="42" r="4" />
      </svg>
      <p className="signup-market-message">Ajude a gente a <strong>crescer</strong> no mercado das <strong>criptomoedas.</strong></p>
    </div>
  );
}