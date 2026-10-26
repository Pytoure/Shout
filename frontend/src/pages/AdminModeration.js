import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { reportsApi } from "../lib/api";
import { htmlToText } from "../lib/sanitize";
import { timeAgo } from "../lib/format";

const REASON_LABELS = {
  harassment: "Harcèlement",
  hate: "Haine",
  self_harm: "Danger / automutilation",
  minor_safety: "Sécurité d'un mineur",
  sexual: "Sexuel",
  spam: "Spam",
  other: "Autre",
};
const URGENT = ["self_harm", "minor_safety"];

function Preview({ report }) {
  const p = report.preview;
  if (!p) return <p className="text-[13px] italic text-subtle">{t("Contenu supprimé ou indisponible")}</p>;
  if (report.targetType === "post") {
    return p.mediaType === "video"
      ? <video src={p.mediaUrl} className="max-h-48 rounded-xl" controls />
      : <img src={p.mediaUrl} alt="" className="max-h-48 rounded-xl" />;
  }
  const text = report.targetType === "shout" ? htmlToText(p.content) : p.content || p.text;
  return <p className="whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-[14px]">{text}</p>;
}

export default function AdminModeration() {
  const { user } = useAuth();
  const [status, setStatus] = useState("open");
  const [reports, setReports] = useState(null);

  const load = useCallback(() => {
    setReports(null);
    reportsApi.list(status).then(setReports).catch((err) => {
      toast.error(err.message);
      setReports([]);
    });
  }, [status]);

  useEffect(load, [load]);

  const resolve = async (r, action) => {
    setReports((list) => list.filter((x) => !(x.targetType === r.targetType && x.targetId === r.targetId)));
    try {
      await reportsApi.resolve(r._id, action);
    } catch (err) {
      toast.error(err.message);
      load();
    }
  };

  if (user?.role !== "admin") {
    return (
      <AppShell>
        <PageHeader title={t("Modération")} />
        <EmptyState icon={ShieldCheck} title={t("Accès réservé")} description={t("Cette page est réservée à l'équipe de modération.")} />
      </AppShell>
    );
  }

  // Les cas urgents d'abord.
  const sorted = reports && [...reports].sort((a, b) => URGENT.includes(b.reason) - URGENT.includes(a.reason));

  return (
    <AppShell>
      <PageHeader title={t("Modération")} subtitle={t("Signalements de la communauté")}>
        <div className="flex gap-2 px-4 pb-3">
          {[
            { key: "open", label: t("À traiter") },
            { key: "resolved", label: t("Traités") },
            { key: "dismissed", label: t("Rejetés") },
          ].map((s) => (
            <button key={s.key} onClick={() => setStatus(s.key)} className={`chip ${status === s.key ? "chip-active" : ""}`}>{s.label}</button>
          ))}
        </div>
      </PageHeader>

      {!sorted ? (
        <div className="flex justify-center py-10 text-muted"><Spinner /></div>
      ) : sorted.length === 0 ? (
        <EmptyState emoji="✅" title={t("Rien à traiter")} description={t("Aucun signalement dans cette catégorie.")} />
      ) : (
        sorted.map((r) => (
          <article key={r._id} className={`border-b border-line px-4 py-4 ${URGENT.includes(r.reason) ? "bg-danger/5" : ""}`}>
            <div className="flex items-center gap-2 text-[13px]">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${URGENT.includes(r.reason) ? "bg-danger text-white" : "bg-surface-2"}`}>
                {t(REASON_LABELS[r.reason] || r.reason)}
              </span>
              <span className="text-muted">{r.targetType} · {timeAgo(r.createdAt)} · {t("par {name}", { name: r.reporter?.username || "?" })}</span>
            </div>
            {r.targetUser && (
              <Link to={`/u/${r.targetUser._id}`} className="mt-2 flex items-center gap-2 text-[14px] font-semibold">
                <Avatar user={r.targetUser} size="xs" /> {r.targetUser.username}
              </Link>
            )}
            <div className="mt-2"><Preview report={r} /></div>
            {r.details && <p className="mt-2 text-[13px] text-muted">« {r.details} »</p>}
            {status === "open" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {r.targetType !== "user" && <button className="btn btn-danger btn-sm" onClick={() => resolve(r, "hide")}>{t("Masquer")}</button>}
                {["shout", "comment", "post", "message"].includes(r.targetType) && (
                  <button className="btn btn-outline btn-sm text-danger" onClick={() => resolve(r, "delete")}>{t("Supprimer")}</button>
                )}
                {r.preview?.hidden && <button className="btn btn-outline btn-sm" onClick={() => resolve(r, "restore")}>{t("Rétablir")}</button>}
                <button className="btn btn-ghost btn-sm" onClick={() => resolve(r, "dismiss")}>{t("Rejeter")}</button>
              </div>
            )}
          </article>
        ))
      )}
    </AppShell>
  );
}
