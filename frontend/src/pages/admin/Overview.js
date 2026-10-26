import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Radio } from "lucide-react";
import { adminApi } from "../../lib/api";
import { EMOTIONS, getEmotion } from "../../lib/constants";
import { t } from "../../i18n";
import { BarList, ErrorNote, PageTitle, Panel, RefreshButton, Segmented, SkeletonBlock, StatTile, TrendChart, ValenceChart, dateTime, duration, num, pct, useAdminData } from "./ui";

const PERIODS = [7, 30, 90];

export default function Overview() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useAdminData(() => adminApi.overview(days), [days]);
  const k = data?.kpis;
  const vs = t("vs {n} j précédents", { n: days });

  const emotionTotal = data ? data.emotions.reduce((a, e) => a + e.count, 0) : 0;
  const emotionItems = (data?.emotions || []).map((e) => {
    const em = getEmotion(e.emotion);
    return { key: e.emotion, label: em.label, icon: em.emoji, value: e.count };
  });
  const heavyShare = data
    ? Math.round((data.emotions.filter((e) => (EMOTIONS.find((x) => x.key === e.emotion)?.score ?? 0) <= -2).reduce((a, e) => a + e.count, 0) / Math.max(1, emotionTotal)) * 100)
    : null;

  return (
    <>
      <PageTitle
        title={t("Vue d'ensemble")}
        description={data ? t("Mis à jour {date}", { date: dateTime(data.generatedAt) }) : t("Santé de la communauté et croissance")}
        actions={
          <>
            <Segmented label={t("Période")} value={days} onChange={setDays} options={PERIODS.map((d) => ({ value: d, label: t("{n} j", { n: d }) }))} />
            <RefreshButton onClick={reload} loading={loading} />
          </>
        }
      />
      <ErrorNote error={error} onRetry={reload} />

      {k && k.reportsUrgent > 0 && (
        <Link to="/admin/moderation?reason=urgent" className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/5 px-4 py-3 text-[14px] font-semibold text-danger">
          <span className="flex items-center gap-2">
            <AlertTriangle size={18} /> {t("{n} signalement(s) urgent(s) : danger ou sécurité d'un mineur", { n: k.reportsUrgent })}
          </span>
          <ArrowRight size={16} />
        </Link>
      )}

      {!data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <SkeletonBlock key={i} className="h-[110px]" />)}
        </div>
      ) : (
        <>
          {/* Audience */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("Utilisateurs")} value={num(k.usersTotal)} change={k.signups.change} hint={t("+{n} inscrits", { n: num(k.signups.value) })} />
            <StatTile label={t("Actifs aujourd'hui")} value={num(k.dau)} hint={t("Semaine {w} · Mois {m}", { w: num(k.wau), m: num(k.mau) })} />
            <StatTile label={t("Fidélité (actifs jour / mois)")} value={pct(k.stickiness)} hint={t("Bon au-delà de 20 %")} />
            <StatTile label={t("Rétention J7")} value={pct(k.retentionD7)} hint={t("Cohorte de {n} inscrits", { n: num(k.retentionCohort) })} />
          </div>

          {/* Engagement & bien-être */}
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("Shouts publiés")} value={num(k.shouts.value)} change={k.shouts.change} hint={vs} />
            <StatTile label={t("Échos (réponses)")} value={num(k.echoes.value)} change={k.echoes.change} hint={vs} />
            <StatTile label={t("Shouts ayant reçu un écho")} value={pct(k.echoRate)} hint={t("Personne ne doit crier dans le vide")} />
            <StatTile label={t("Délai médian du 1er écho")} value={duration(k.medianFirstEchoMinutes)} hint={t("Plus c'est court, mieux c'est")} />
            <StatTile label={t("Messages privés")} value={num(k.messages.value)} change={k.messages.change} hint={vs} />
            <StatTile label={t("Check-ins d'humeur")} value={num(k.checkins.value)} change={k.checkins.change} hint={vs} />
            <StatTile label={t("Photos et vidéos")} value={num(k.posts.value)} change={k.posts.change} hint={vs} />
            <StatTile label={t("Cercles créés")} value={num(k.circles?.value)} change={k.circles?.change} hint={t("{n} ouverts en ce moment", { n: num(k.circlesActive) })} />
            <StatTile label={t("Messages dans les cercles")} value={num(k.circleMessages?.value)} change={k.circleMessages?.change} hint={vs} />
            <StatTile
              label={t("Signalements ouverts")}
              value={num(k.reportsOpen)}
              hint={k.reportsUrgent ? t("dont {n} urgent(s)", { n: k.reportsUrgent }) : t("Aucun urgent")}
              tone={k.reportsUrgent ? "critical" : undefined}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Panel title={t("Inscriptions par jour")} subtitle={t("{n} sur la période", { n: num(k.signups.value) })}>
              <TrendChart data={data.series.signups} label={t("Inscriptions par jour")} />
            </Panel>
            <Panel title={t("Shouts par jour")} subtitle={t("{n} sur la période", { n: num(k.shouts.value) })}>
              <TrendChart data={data.series.shouts} label={t("Shouts par jour")} />
            </Panel>
            <Panel title={t("Échos par jour")} subtitle={t("Réponses de soutien aux shouts")}>
              <TrendChart data={data.series.echoes} label={t("Échos par jour")} />
            </Panel>
            <Panel title={t("Messages privés par jour")} subtitle={t("Volume uniquement, jamais le contenu")}>
              <TrendChart data={data.series.messages} label={t("Messages privés par jour")} />
            </Panel>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <Panel
              className="lg:col-span-3"
              title={t("Climat émotionnel")}
              subtitle={t("Valence moyenne des shouts et check-ins, de -3 (très difficile) à +2 (très positif)")}
            >
              <ValenceChart data={data.series.valence} />
            </Panel>
            <Panel
              className="lg:col-span-2"
              title={t("Émotions exprimées")}
              subtitle={heavyShare !== null ? t("{n} % d'émotions lourdes sur la période", { n: heavyShare }) : null}
              bodyClass="max-h-[300px] overflow-y-auto p-5"
            >
              <BarList items={emotionItems} total={emotionTotal} empty={t("Aucun shout sur la période")} />
            </Panel>
          </div>

          <Link to="/admin/live" className="card mt-4 flex items-center justify-between gap-3 p-4 transition hover:bg-surface-2">
            <span className="flex items-center gap-3 text-[14px]">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
              </span>
              <Radio size={16} className="text-muted" />
              <b>{t("{n} en ligne", { n: num(data.realtime.online) })}</b>
              <span className="text-muted">
                {t("{w} en attente pour se confier · {r} conversations anonymes", { w: data.realtime.confide.waiting, r: data.realtime.confide.rooms })}
              </span>
            </span>
            <ArrowRight size={16} className="text-muted" />
          </Link>
        </>
      )}
    </>
  );
}
