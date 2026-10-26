import React from "react";
import { Link } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import { adminApi } from "../../lib/api";
import { getEmotion } from "../../lib/constants";
import { timeAgo } from "../../lib/format";
import { t } from "../../i18n";
import { BarList, ErrorNote, MiniBars, PageTitle, Panel, SkeletonBlock, StatTile, dateTime, num, useAdminData } from "./ui";

const REFRESH_MS = 10000;

export default function Live() {
  const { data, error, reload } = useAdminData(() => adminApi.realtime(), [], { interval: REFRESH_MS });
  const sum = (key) => (data?.lastHour || []).reduce((a, b) => a + b[key], 0);
  const waitingItems = data
    ? Object.entries(data.confide.waitingByEmotion).map(([k, v]) => {
        const e = getEmotion(k);
        return { key: k, label: e.label, icon: e.emoji, value: v };
      })
    : [];

  return (
    <>
      <PageTitle
        title={t("Temps réel")}
        description={
          <span className="inline-flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            {data ? t("Actualisé automatiquement · {date}", { date: dateTime(data.at) }) : t("Connexion…")}
          </span>
        }
      />
      <ErrorNote error={error} onRetry={reload} />

      {!data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <SkeletonBlock key={i} className="h-[110px]" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatTile label={t("En ligne")} value={num(data.online)} hint={t("{n} connexions ouvertes", { n: num(data.sockets) })} />
            <StatTile label={t("App au premier plan")} value={num(data.foreground)} hint={t("Les autres reçoivent des push")} />
            <StatTile label={t("En attente pour se confier")} value={num(data.confide.waiting)} hint={data.confide.waiting ? t("Attente max {n} s", { n: data.confide.longestWaitSec }) : t("Personne n'attend")} tone={data.confide.longestWaitSec > 300 ? "critical" : undefined} />
            <StatTile label={t("Conversations anonymes")} value={num(data.confide.rooms)} hint={t("{n} personnes en échange", { n: num(data.confide.rooms * 2) })} />
            <StatTile label={t("Cercles animés")} value={num(data.circlesLive)} hint={t("Avec au moins une personne connectée")} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {[
              ["shouts", t("Shouts · dernière heure")],
              ["echoes", t("Échos · dernière heure")],
              ["messages", t("Messages · dernière heure")],
            ].map(([key, label]) => (
              <Panel key={key} title={label} subtitle={t("{n} au total, par tranche de 5 min", { n: num(sum(key)) })}>
                <MiniBars data={data.lastHour} dataKey={key} label={label} />
              </Panel>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Panel title={t("Ce que ressentent les personnes en attente")} subtitle={t("Pour décider s'il faut mobiliser des écoutants")}>
              <BarList items={waitingItems} total={data.confide.waiting} empty={t("Personne n'attend en ce moment")} />
            </Panel>
            <Panel title={t("Derniers inscrits")} bodyClass="divide-y divide-line">
              {data.latestUsers.map((u) => (
                <Link key={u._id} to={`/admin/users/${u._id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-surface-2/60">
                  <Avatar user={u} size="sm" />
                  <span className="flex-1 font-medium">{u.username}</span>
                  <span className="text-[13px] text-muted">{timeAgo(u.createdAt)}</span>
                </Link>
              ))}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
