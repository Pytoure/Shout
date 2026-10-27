import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, EyeOff, RotateCcw, Trash2, UserX } from "lucide-react";
import { toast } from "react-toastify";
import Avatar from "../../components/ui/Avatar";
import Confirm from "../../components/ui/Confirm";
import EmptyState from "../../components/ui/EmptyState";
import { adminApi } from "../../lib/api";
import { htmlToText } from "../../lib/sanitize";
import { getEmotion } from "../../lib/constants";
import { imageUrl } from "../../lib/media";
import { timeAgo } from "../../lib/format";
import { t } from "../../i18n";
import AudioPlayer from "../../components/shout/AudioPlayer";
import SuspendSheet from "./SuspendSheet";
import { ErrorNote, PageTitle, RefreshButton, Segmented, SkeletonBlock, StatusBadge, num, useAdminData } from "./ui";

export const REASON_LABELS = {
  minor_safety: "Sécurité d'un mineur",
  self_harm: "Danger / automutilation",
  harassment: "Harcèlement",
  hate: "Haine",
  sexual: "Sexuel",
  spam: "Spam",
  other: "Autre",
};
const TYPE_LABELS = { shout: "Shout", comment: "Écho", post: "Publication", message: "Message privé", user: "Profil", circle: "Cercle", circle_message: "Message de cercle", post_comment: "Commentaire" };
const URGENT = ["self_harm", "minor_safety"];

function Preview({ item }) {
  const p = item.preview;
  if (!p) return <p className="text-[13px] italic text-subtle">{t("Contenu supprimé ou indisponible")}</p>;
  if (item.targetType === "post") {
    return p.mediaType === "video" ? (
      <video src={p.mediaUrl} className="max-h-56 rounded-xl bg-black" controls preload="metadata" />
    ) : (
      <img src={imageUrl(p.mediaUrl, 480)} alt="" className="max-h-56 rounded-xl" loading="lazy" />
    );
  }
  if (item.targetType === "user") {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
        <Avatar user={p} size="md" />
        <div className="min-w-0">
          <p className="font-semibold">{p.username}</p>
          {p.bio && <p className="truncate text-[13px] text-muted">{p.bio}</p>}
        </div>
      </div>
    );
  }
  const text =
    item.targetType === "shout" ? htmlToText(p.content) : item.targetType === "circle" ? [p.title, p.description].filter(Boolean).join(" — ") : p.content || p.text;
  const emotion = item.targetType === "shout" && p.emotion ? getEmotion(p.emotion) : null;
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      {emotion && <p className="mb-1 text-[12px] font-semibold text-muted">{emotion.emoji} {emotion.label}</p>}
      {text && <p className="line-clamp-6 whitespace-pre-wrap break-words text-[14px]">{text}</p>}
      {p.audio && <AudioPlayer src={p.audio} className="mt-2 max-w-[320px]" />}
      {p.hidden && (
        <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-muted">
          <EyeOff size={12} /> {t("Actuellement masqué")}
        </p>
      )}
    </div>
  );
}

function ReportCard({ item, onAction, onSuspend }) {
  const author = item.targetUser;
  const canEditContent = ["shout", "comment", "post", "circle", "circle_message"].includes(item.targetType);
  return (
    <article className={`card p-5 ${item.urgent ? "border-danger/50" : ""}`}>
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        {item.urgent && (
          <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2 py-0.5 font-bold text-white">
            <AlertTriangle size={12} /> {t("Urgent")}
          </span>
        )}
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold">{t(TYPE_LABELS[item.targetType])}</span>
        {Object.entries(item.reasons).map(([r, n]) => (
          <span key={r} className={`rounded-full px-2 py-0.5 font-semibold ${URGENT.includes(r) ? "bg-danger/10 text-danger" : "bg-surface-2 text-muted"}`}>
            {t(REASON_LABELS[r] || r)}
            {n > 1 ? ` ×${n}` : ""}
          </span>
        ))}
        <span className="ml-auto text-subtle">
          {t("{n} signalement(s)", { n: item.count })} · {timeAgo(item.createdAt)}
        </span>
      </div>

      <div className="mt-3">
        <Preview item={item} />
      </div>
      {item.details && <p className="mt-2 text-[13px] text-muted">« {item.details} »</p>}

      {author && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          <Link to={`/admin/users/${author._id}`} className="flex items-center gap-2 font-semibold hover:underline">
            <Avatar user={author} size="xs" /> {author.username}
          </Link>
          {author.status && author.status !== "active" && <StatusBadge status={author.status} />}
          <span className="text-muted">
            {t("Historique : {n} signalement(s), {u} confirmé(s)", { n: item.authorHistory.total, u: item.authorHistory.upheld })}
          </span>
        </div>
      )}

      {item.status === "open" && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <button className="btn btn-sm btn-secondary gap-1.5" onClick={() => onAction(item, "dismiss")}>
            <Check size={14} /> {t("Rien à signaler")}
          </button>
          {canEditContent && !item.preview?.hidden && (
            <button className="btn btn-sm btn-secondary gap-1.5" onClick={() => onAction(item, "hide")}>
              <EyeOff size={14} /> {t("Masquer")}
            </button>
          )}
          {canEditContent && item.preview?.hidden && (
            <button className="btn btn-sm btn-secondary gap-1.5" onClick={() => onAction(item, "restore")}>
              <RotateCcw size={14} /> {t("Restaurer")}
            </button>
          )}
          {(canEditContent || item.targetType === "message") && item.preview && (
            <button className="btn btn-sm btn-outline gap-1.5 text-danger" onClick={() => onAction(item, "delete", true)}>
              <Trash2 size={14} /> {t("Supprimer")}
            </button>
          )}
          {author && (
            <button className="btn btn-sm btn-outline gap-1.5 text-danger" onClick={() => onSuspend(item)}>
              <UserX size={14} /> {t("Suspendre l'auteur")}
            </button>
          )}
        </div>
      )}
      {item.status !== "open" && item.resolution && (
        <p className="mt-3 text-[13px] text-muted">{t("Décision : {d}", { d: item.resolution })}</p>
      )}
    </article>
  );
}

export default function Moderation() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "open";
  const reason = params.get("reason") || "";
  const type = params.get("type") || "";
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const { data, error, loading, reload, setData } = useAdminData(
    () => adminApi.reports({ status, type, reason: reason === "urgent" ? "" : reason }),
    [status, type, reason]
  );
  const [confirm, setConfirm] = useState(null);
  const [suspend, setSuspend] = useState(null);

  const items = (data?.items || []).filter((i) => reason !== "urgent" || i.urgent);
  const open = data?.openByReason || {};
  const urgentCount = (open.self_harm || 0) + (open.minor_safety || 0);

  const act = async (item, action) => {
    setData((d) => ({ ...d, items: d.items.filter((x) => x._id !== item._id) }));
    try {
      await adminApi.resolveReport(item._id, action);
      toast.success(t("Signalement traité"));
    } catch (err) {
      toast.error(err.message);
      reload(true);
    }
  };
  const onAction = (item, action, needsConfirm) => (needsConfirm ? setConfirm({ item, action }) : act(item, action));

  return (
    <>
      <PageTitle
        title={t("Modération")}
        description={t("Les cas urgents d'abord, puis les contenus les plus signalés, puis les plus anciens.")}
        actions={<RefreshButton onClick={reload} loading={loading} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          label={t("Statut")}
          value={status}
          onChange={(v) => set("status", v === "open" ? "" : v)}
          options={[
            { value: "open", label: t("À traiter") },
            { value: "resolved", label: t("Sanctionnés") },
            { value: "dismissed", label: t("Classés") },
          ]}
        />
        <select className="input h-9 w-auto py-0 text-[13px]" value={type} onChange={(e) => set("type", e.target.value)} aria-label={t("Type de contenu")}>
          <option value="">{t("Tous les types")}</option>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{t(v)}</option>
          ))}
        </select>
      </div>

      {status === "open" && (
        <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
          <button className={`chip shrink-0 ${!reason ? "chip-active" : ""}`} onClick={() => set("reason", "")}>
            {t("Tous")} · {num(Object.values(open).reduce((a, b) => a + b, 0))}
          </button>
          <button className={`chip shrink-0 ${reason === "urgent" ? "chip-active" : ""} ${urgentCount ? "!border-danger/50 text-danger" : ""}`} onClick={() => set("reason", "urgent")}>
            <AlertTriangle size={13} /> {t("Urgents")} · {num(urgentCount)}
          </button>
          {Object.entries(REASON_LABELS).map(([k, v]) => (
            <button key={k} className={`chip shrink-0 ${reason === k ? "chip-active" : ""}`} onClick={() => set("reason", k)}>
              {t(v)} · {num(open[k] || 0)}
            </button>
          ))}
        </div>
      )}

      <ErrorNote error={error} onRetry={reload} />
      {!data ? (
        <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <SkeletonBlock key={i} className="h-48" />)}</div>
      ) : !items.length ? (
        <EmptyState emoji="🌿" title={status === "open" ? t("File vide") : t("Rien ici")} description={status === "open" ? t("Aucun signalement en attente. Bravo à l'équipe.") : t("Aucun signalement dans cette catégorie.")} />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {items.map((item) => (
            <ReportCard key={item._id} item={item} onAction={onAction} onSuspend={(i) => setSuspend(i.targetUser)} />
          ))}
        </div>
      )}

      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          act(confirm.item, confirm.action);
          setConfirm(null);
        }}
        title={t("Supprimer définitivement ?")}
        description={t("Le contenu sera supprimé pour tout le monde. Cette action est irréversible et tracée.")}
        confirmLabel={t("Supprimer")}
        danger
      />
      <SuspendSheet open={Boolean(suspend)} target={suspend} onClose={() => setSuspend(null)} onDone={() => reload(true)} />
    </>
  );
}
