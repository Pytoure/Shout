import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { adminApi } from "../../lib/api";
import { t } from "../../i18n";
import { ErrorNote, PageTitle, Panel, RefreshButton, SkeletonBlock, StatTile, bytes, dateTime, num, useAdminData } from "./ui";

function Check({ ok, label, hint }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <li className="flex items-start gap-3 py-2.5">
      <Icon size={18} className={`mt-0.5 shrink-0 ${ok ? "text-success" : "text-danger"}`} />
      <div className="text-[14px]">
        <p className="font-semibold">
          {label} <span className={`ml-1 text-[12px] font-semibold ${ok ? "text-success" : "text-danger"}`}>{ok ? t("Opérationnel") : t("Non configuré")}</span>
        </p>
        {hint && <p className="text-[13px] text-muted">{hint}</p>}
      </div>
    </li>
  );
}

function uptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d} j ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

const COLLECTIONS = {
  User: "Utilisateurs",
  Shout: "Shouts",
  Comment: "Échos",
  Post: "Publications",
  Message: "Messages privés",
  Conversation: "Conversations",
  MoodEntry: "Check-ins",
  Notification: "Notifications",
  Report: "Signalements",
  AdminAction: "Journal d'audit",
  Circle: "Cercles",
  CircleMessage: "Messages de cercle",
};

export default function System() {
  const { data, error, loading, reload } = useAdminData(() => adminApi.system(), [], { interval: 30000 });

  return (
    <>
      <PageTitle title={t("Système")} description={t("État du serveur, de la base de données et des intégrations.")} actions={<RefreshButton onClick={reload} loading={loading} />} />
      <ErrorNote error={error} onRetry={reload} />
      {!data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <SkeletonBlock key={i} className="h-[110px]" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("Disponibilité")} value={uptime(data.server.uptimeSec)} hint={t("Depuis {date}", { date: dateTime(data.server.startedAt) })} />
            <StatTile
              label={t("Base de données")}
              value={data.database.pingMs !== null ? `${data.database.pingMs} ms` : "—"}
              hint={data.database.connected ? t("Connectée · {name}", { name: data.database.name }) : t("Déconnectée")}
              tone={data.database.connected ? undefined : "critical"}
            />
            <StatTile label={t("Mémoire utilisée")} value={bytes(data.server.memory.rss)} hint={t("Tas {used} / {total}", { used: bytes(data.server.memory.heapUsed), total: bytes(data.server.memory.heapTotal) })} />
            <StatTile label={t("Connexions temps réel")} value={num(data.realtime.sockets)} hint={t("{n} utilisateurs en ligne", { n: num(data.realtime.online) })} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Panel title={t("Intégrations")}>
              <ul className="divide-y divide-line">
                <Check ok={data.database.connected} label="MongoDB Atlas" hint={data.database.state} />
                <Check ok={data.integrations.push} label={t("Notifications push (Firebase)")} hint={!data.integrations.push ? t("Ajoute FIREBASE_SERVICE_ACCOUNT sur le serveur.") : null} />
                <Check ok={data.integrations.cloudinary} label={t("Médias (Cloudinary)")} hint={!data.integrations.cloudinary ? t("Ajoute CLOUD_NAME, CLOUD_API_KEY et CLOUD_API_SECRET.") : null} />
                <Check ok={data.integrations.adminBootstrap} label={t("Admins de secours (ADMIN_EMAILS)")} hint={t("Ces identifiants retrouvent l'accès admin à leur prochaine connexion.")} />
              </ul>
            </Panel>
            <Panel title={t("Serveur")}>
              <dl className="divide-y divide-line text-[14px]">
                {[
                  [t("Environnement"), data.server.env],
                  [t("Version déployée"), data.server.commit || "—"],
                  [t("Service"), data.server.service || "—"],
                  ["Node.js", data.server.node],
                  [t("Plateforme"), data.server.platform],
                  [t("Frontend autorisé"), data.integrations.frontendUrl || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="truncate text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>

          <Panel className="mt-4" title={t("Données")} subtitle={data.database.stats ? t("{data} de données · {index} d'index", { data: bytes(data.database.stats.dataSize), index: bytes(data.database.stats.indexSize) }) : null}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {Object.entries(COLLECTIONS).map(([k, label]) => (
                <div key={k} className="rounded-xl bg-surface-2 px-3 py-2.5">
                  <p className="text-[12px] text-muted">{t(label)}</p>
                  <p className="font-display text-lg font-bold tabular-nums">{num(data.counts[k])}</p>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
