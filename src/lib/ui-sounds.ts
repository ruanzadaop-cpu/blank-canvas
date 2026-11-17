// Short synthesized UI sounds (Web Audio). Browsers unlock audio on the first user gesture.
type Kind = "click" | "confirm" | "error";
let ctx: AudioContext | null = null;
function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
const notes: Record<Kind, [number, number, OscillatorType][]> = {
  click: [[1320, 0, "sine"], [2640, 0.005, "triangle"]],
  confirm: [[660, 0, "sine"], [990, 0.08, "sine"], [1320, 0.16, "triangle"]],
  error: [[220, 0, "square"], [165, 0.11, "square"]],
};
export function playUiSound(kind: Kind) {
  try {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const len = kind === "click" ? 0.09 : 0.32;
    const vol = kind === "error" ? 0.035 : kind === "click" ? 0.05 : 0.06;
    for (const [f, d, type] of notes[kind]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, now + d);
      g.gain.setValueAtTime(0.0001, now + d);
      g.gain.exponentialRampToValueAtTime(vol, now + d + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + len);
      o.connect(g).connect(c.destination);
      o.start(now + d);
      o.stop(now + d + len + 0.02);
    }
  } catch { /* áudio indisponível */ }
}
