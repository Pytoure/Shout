import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Feather, Share } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { moodApi, shoutsApi } from "../lib/api";
import { locale, t, tp } from "../i18n";
import { getEmotion } from "../lib/constants";

const MOOD_LABELS = { 3: t("Rayonnant"), 2: t("Bien"), 1: t("Plutôt bien"), 0: t("Neutre"), "-1": t("Mitigé"), "-2": t("Difficile"), "-3": t("Très dur") };
const moodLabel = (score) => MOOD_LABELS[Math.round(score)] || t("Neutre");

// Agrège les shouts des 7 derniers jours (aujourd'hui inclus).
function buildWeek(shouts) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return { date: d, label: d.toLocaleDateString(locale, { weekday: "short" }).replace(".", ""), items: [] };
  });
  shouts.forEach((s) => {
    const d = new Date(s.createdAt);
    d.setHours(0, 0, 0, 0);
    const day = days.find((x) => x.date.getTime() === d.getTime());
    if (day) day.items.push(s);
  });
  return days.map((d) => {
    if (!d.items.length) return { day: d.label, score: null, count: 0, dominant: null };
    const score = d.items.reduce((a, s) => a + getEmotion(s.emotion).score, 0) / d.items.length;
    const counts = {};
    d.items.forEach((s) => (counts[s.emotion] = (counts[s.emotion] || 0) + 1));
    const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    return { day: d.label, score: Math.round(score * 10) / 10, count: d.items.length, dominant };
  });
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length || payload[0].payload.score === null) return null;
  const p = payload[0].payload;
  const emo = getEmotion(p.dominant);
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <p className="font-semibold capitalize">{p.day}</p>
      <p className="text-muted">{t("Humeur :")} <span className="font-semibold text-ink">{moodLabel(p.score)}</span> ({p.score > 0 ? "+" : ""}{p.score})</p>
      <p className="text-muted">{t("Dominante :")} <span className="text-ink">{emo.emoji} {emo.label}</span></p>
      <p className="text-muted">{tp(p.count, "{n} entrée", "{n} entrées")}</p>
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl bg-surface-2/70 p-4">
      <p className="text-[12px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold">{value}</p>
      {hint && <p className="text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

export default function GEM() {
  const { user } = useAuth();
  const cardRef = useRef(null);
  const [shouts, setShouts] = useState(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let alive = true;
    const since = Date.now() - 7 * 86400000;
    // Le GEM combine les shouts publics et les check-ins privés.
    Promise.all([
      shoutsApi.byUser(user._id, { limit: 100 }).then((res) => res.items).catch(() => []),
      moodApi.list(7).then((res) => res.entries).catch(() => []),
    ]).then(([items, moods]) => {
      if (!alive) return;
      setShouts([
        ...items.filter((s) => new Date(s.createdAt).getTime() >= since),
        ...moods.map((m) => ({ emotion: m.emotion, createdAt: `${m.day}T12:00:00` })),
      ]);
    });
    return () => {
      alive = false;
    };
  }, [user._id]);

  const week = useMemo(() => (shouts ? buildWeek(shouts) : []), [shouts]);
  const summary = useMemo(() => {
    if (!shouts?.length) return null;
    const counts = {};
    shouts.forEach((s) => (counts[s.emotion] = (counts[s.emotion] || 0) + 1));
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const avg = shouts.reduce((a, s) => a + getEmotion(s.emotion).score, 0) / shouts.length;
    return { ranked, avg, total: shouts.length, activeDays: week.filter((d) => d.count).length };
  }, [shouts, week]);

  const share = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const bg = getComputedStyle(document.body).backgroundColor;
      const canvas = await html2canvas(cardRef.current, { scale: 2, useCORS: true, backgroundColor: bg });
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      const file = new File([blob], `GEM-${user.username}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t("Mon GEM · Shout"), text: `${t("Ma semaine émotionnelle sur Shout ✨")} ${window.location.origin}` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(a.href);
        toast(t("Image téléchargée"));
      }
    } catch (err) {
      if (err?.name !== "AbortError") toast.error(t("Impossible de générer l'image"));
    } finally {
      setSharing(false);
    }
  };

  const top = summary && getEmotion(summary.ranked[0][0]);

  return (
    <AppShell>
      <PageHeader
        title={t("Mon GEM")}
        subtitle={t("Graphique émotionnel · 7 derniers jours")}
        right={summary && (
          <button className="btn btn-outline btn-sm" onClick={share} disabled={sharing}>
            {sharing ? <Spinner size={16} /> : <Share size={16} />} {t("Partager")}
          </button>
        )}
      />

      {!shouts ? (
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : !summary ? (
        <EmptyState
          icon={Feather}
          title={t("Pas encore de données cette semaine")}
          description={t("Ton GEM se construit à partir de tes shouts et de tes check-ins. Note ton humeur chaque jour pour voir ta courbe.")}
          action={<Link to="/checkin" className="btn btn-spark btn-md">{t("Faire mon check-in")}</Link>}
        />
      ) : (
        <div ref={cardRef} className="space-y-4 bg-bg p-4">
          <div className="grid grid-cols-3 gap-3">
            <Stat label={t("Entrées")} value={summary.total} hint={t("{n}/7 jours", { n: summary.activeDays })} />
            <Stat label={t("Humeur")} value={`${summary.avg > 0 ? "+" : ""}${summary.avg.toFixed(1)}`} hint={moodLabel(summary.avg)} />
            <Stat label={t("Dominante")} value={top.emoji} hint={top.label} />
          </div>

          <div className="card p-4">
            <h2 className="font-display text-[17px] font-bold">{t("Humeur moyenne par jour")}</h2>
            <p className="text-[13px] text-muted">{t("De −3 (très dur) à +3 (rayonnant). Survole un point pour le détail.")}</p>
            <div className="mt-4 h-64" role="img" aria-label={`${t("Humeur sur 7 jours :")} ${week.map((d) => `${d.day} ${d.score ?? "—"}`).join(", ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={week} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gemFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "rgb(var(--muted))", fontSize: 12 }} />
                  <YAxis domain={[-3, 3]} ticks={[-3, 0, 3]} tickLine={false} axisLine={false} tick={{ fill: "rgb(var(--muted))", fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="rgb(var(--subtle))" strokeOpacity={0.6} />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgb(var(--subtle))", strokeDasharray: "3 3" }} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="rgb(var(--accent))"
                    strokeWidth={2}
                    fill="url(#gemFill)"
                    connectNulls
                    dot={{ r: 4.5, strokeWidth: 2, stroke: "rgb(var(--surface))", fill: "rgb(var(--accent))" }}
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "rgb(var(--surface))" }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-4">
            <h2 className="font-display text-[17px] font-bold">{t("Tes émotions de la semaine")}</h2>
            <ul className="mt-3 space-y-2.5">
              {summary.ranked.map(([key, n]) => {
                const e = getEmotion(key);
                return (
                  <li key={key} className="flex items-center gap-3 text-[14px]">
                    <span className="w-28 shrink-0 truncate">{e.emoji} {e.label}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full" style={{ width: `${(n / summary.ranked[0][1]) * 100}%`, backgroundColor: e.color }} />
                    </span>
                    <span className="w-6 text-right font-semibold tabular-nums">{n}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="px-1 text-center text-[12px] text-subtle">{t("GEM de {name}", { name: user.username })} · shout</p>
        </div>
      )}
    </AppShell>
  );
}
