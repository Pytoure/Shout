import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatDuration } from "../../lib/format";
import { t } from "../../i18n";
import { audioUrl } from "../../lib/media";

const BARS = 36;

// Forme d'onde décorative stable dérivée de l'URL.
const fakeWave = (seed = "") => {
  let h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return Array.from({ length: BARS }, () => {
    h = (h * 1103515245 + 12345) >>> 0;
    return 0.25 + ((h >>> 16) % 1000) / 1333;
  });
};

/** Lecteur vocal compact façon messagerie (un seul lecteur actif à la fois). */
export default function AudioPlayer({ src, accent = "#2563eb", className = "", duration: knownDuration = 0 }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration);
  const wave = useRef(fakeWave(src)).current;

  useEffect(() => {
    const pauseOthers = (e) => e.detail !== audioRef.current && audioRef.current?.pause();
    window.addEventListener("shout:audio-play", pauseOthers);
    return () => window.removeEventListener("shout:audio-play", pauseOthers);
  }, []);

  const toggle = (e) => {
    e.stopPropagation();
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      window.dispatchEvent(new CustomEvent("shout:audio-play", { detail: a }));
      a.play().catch(() => {});
    } else a.pause();
  };

  const seek = (e) => {
    e.stopPropagation();
    const a = audioRef.current;
    if (!a || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  const progress = duration ? time / duration : 0;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-2.5 pr-4 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <audio
        ref={audioRef}
        src={audioUrl(src)}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setTime(0);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
      />
      <button
        onClick={toggle}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition active:scale-90"
        style={{ backgroundColor: accent }}
        aria-label={playing ? t("Pause") : t("Lecture")}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className="flex h-8 flex-1 cursor-pointer items-center gap-[2px]" onClick={seek} role="slider" aria-label={t("Progression")} aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
        {wave.map((h, i) => (
          <span
            key={i}
            className="flex-1 rounded-full transition-colors"
            style={{ height: `${h * 100}%`, backgroundColor: i / BARS < progress ? accent : "rgb(var(--subtle) / 0.45)" }}
          />
        ))}
      </div>
      <span className="w-10 text-right text-xs font-medium tabular-nums text-muted">
        {formatDuration(playing || time ? time : duration)}
      </span>
    </div>
  );
}
