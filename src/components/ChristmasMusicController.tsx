import { useEffect, useState } from "react";
import { Music2, Volume2, VolumeX } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getDepositOptionAvailability } from "../lib/option-settings.functions";
import { startChristmasMusic, stopChristmasMusic } from "../lib/christmas-music";

const MUTED_KEY = "bcrypto-christmas-music-muted";

export function ChristmasMusicController() {
  const loadSettings = useServerFn(getDepositOptionAvailability);
  const [christmasEnabled, setChristmasEnabled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [mutedByVisitor, setMutedByVisitor] = useState(false);

  useEffect(() => {
    try {
      setMutedByVisitor(window.localStorage.getItem(MUTED_KEY) === "true");
    } catch {
      setMutedByVisitor(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      loadSettings()
        .then((settings) => {
          if (active) setChristmasEnabled(settings.christmasThemeEnabled && !settings.offline);
        })
        .catch(() => {
          if (active) setChristmasEnabled(false);
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 4000);
    const onThemeChange = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (typeof enabled === "boolean") setChristmasEnabled(enabled);
    };
    window.addEventListener("bcrypto:christmas-theme-change", onThemeChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("bcrypto:christmas-theme-change", onThemeChange);
    };
  }, [loadSettings]);

  useEffect(() => {
    if (!christmasEnabled) {
      stopChristmasMusic();
      setPlaying(false);
      return;
    }

    if (mutedByVisitor) return;

    let started = false;
    const begin = () => {
      if (started) return;
      started = true;
      void startChristmasMusic().then(() => setPlaying(true));
      window.removeEventListener("pointerdown", begin);
      window.removeEventListener("keydown", begin);
      window.removeEventListener("touchstart", begin);
    };

    window.addEventListener("pointerdown", begin, { once: true });
    window.addEventListener("keydown", begin, { once: true });
    window.addEventListener("touchstart", begin, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", begin);
      window.removeEventListener("keydown", begin);
      window.removeEventListener("touchstart", begin);
    };
  }, [christmasEnabled, mutedByVisitor]);

  useEffect(() => {
    if (!christmasEnabled) stopChristmasMusic();
  }, [christmasEnabled]);

  async function toggleMusic() {
    if (!christmasEnabled) return;
    if (playing) {
      stopChristmasMusic();
      setPlaying(false);
      setMutedByVisitor(true);
      try { window.localStorage.setItem(MUTED_KEY, "true"); } catch { /* storage opcional */ }
      return;
    }

    setMutedByVisitor(false);
    try { window.localStorage.removeItem(MUTED_KEY); } catch { /* storage opcional */ }
    await startChristmasMusic();
    setPlaying(true);
  }

  if (!christmasEnabled) return null;

  return (
    <button
      type="button"
      className={`christmas-music-toggle${playing ? " is-playing" : ""}`}
      onClick={toggleMusic}
      aria-label={playing ? "Desativar música natalina" : "Ativar música natalina"}
      title={playing ? "Desativar música natalina" : "Ativar música natalina"}
    >
      {playing ? <Volume2 aria-hidden="true" /> : <Music2 aria-hidden="true" />}
      <span>{playing ? "SOM" : "MÚSICA"}</span>
      {playing ? <i className="christmas-music-equalizer" aria-hidden="true"><b /><b /><b /></i> : <VolumeX className="christmas-music-muted-icon" aria-hidden="true" />}
    </button>
  );
}
