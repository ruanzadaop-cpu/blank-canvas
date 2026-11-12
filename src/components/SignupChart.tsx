import { useId } from "react";

/** Decorative brand illustration, not market prices or investment results. */
export function SignupChart() {
  const id = useId();
  const areaId = `${id}-area`;
  const line = "M12 154 L32 149 L50 156 L70 133 L89 140 L110 117 L129 126 L148 96 L169 103 L190 82 L209 94 L230 63 L250 70 L271 42 L291 51 L316 23 L344 30";

  return (
    <div className="signup-market">
      <div className="signup-market-heading" aria-hidden="true">
        <span className="signup-market-emblem">B</span>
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
          <path d="M32 129v39m38-58v44m40-56v44m38-63v44m42-64v49m40-61v45m41-72v49m45-66v45" />
          <path className="signup-chart-candle-bodies" d="M32 141v14m38-30v16m40-30v19m38-34v17m42-39v18m40-38v18m41-44v20m45-45v18" />
        </g>
        <path className="signup-chart-area" d={`${line} L344 180H12Z`} fill={`url(#${areaId})`} />
        <path className="signup-chart-glow" d={line} />
        <path className="signup-chart-line" pathLength="1" d={line} />
        <circle className="signup-chart-point-halo" cx="344" cy="30" r="8" />
        <circle className="signup-chart-point" cx="344" cy="30" r="3" />
      </svg>
      <p className="signup-market-message">Ajude a gente a <strong>crescer</strong> no mercado das <strong>criptomoedas.</strong></p>
    </div>
  );
}