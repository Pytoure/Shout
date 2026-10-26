import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, EyeOff, ExternalLink, RotateCcw, ShieldCheck, UserX } from "lucide-react";
import { toast } from "react-toastify";
import Avatar from "../../components/ui/Avatar";
import Confirm from "../../components/ui/Confirm";
import { adminApi } from "../../lib/api";
import { getEmotion } from "../../lib/constants";
import { htmlToText } from "../../lib/sanitize";
import { imageUrl } from "../../lib/media";
import { timeAgo } from "../../lib/format";
import { t } from "../../i18n";
import { REASON_LABELS } from "./Moderation";
import { AUDIT_LABELS } from "./Audit";
import SuspendSheet from "./SuspendSheet";
import { BarList, ErrorNote, Panel, RoleBadge, SkeletonBlock, StatusBadge, dateTime, num, useAdminData } from "./ui";

function Fact({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-[14px]">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default function UserDetail() {
  const { id } = useParams();
  const { data, error, reload } = useAdminData(() => adminApi.user(id), [id]);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);

  if (error && !data) return <ErrorNote error={error} onRetry={reload} />;
  if (!data) return <div className="space-y-3"><SkeletonBlock className="h-40" /><SkeletonBlock className="h-64" /></div>;

  const { user: u, stats, recent, history, permissions } = data;
  const blocked = u.status !== "active";

  const run = async (fn, success) => {
    try {
      const res = await fn();
      toast.success(res?.message || success);
      reload(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const reasons = Object.entries(stats.byReason).map(([k, v]) => ({ key: k, label: t(REASON_LABELS[k] || k), value: v }));
  const mood = u.lastMood ? getEmotion(u.lastMood.emotion) : null;

  return (
    <>
      <Link to="/admin/users" className="mb-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-muted hover:text-ink">
        <ArrowLeft size={16} /> {t("Utilisateurs")}
      </Link>

      <section className="card mb-4 p-5">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar user={u} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold">{u.username}</h1>
              <RoleBadge role={u.role} />
              <StatusBadge status={u.status} />
              {u.online && <span className="text-[13px] font-semibold text-success">● {t("En ligne")}</span>}
            </div>
            <p className="mt-1 text-[14px] text-muted">{u.emailOrPhone}</p>
            {u.bio && <p className="mt-2 text-[14px]">{u.bio}</p>}
            {blocked && (
              <p className="mt-2 rounded-xl bg-danger/5 px-3 py-2 text-[13px] text-danger">
                {u.status === "banned" ? t("Compte désactivé") : t("Suspendu jusqu'au {date}", { date: dateTime(u.suspendedUntil) })}
                {u.suspendReason ? ` · ${u.suspendReason}` : ""}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/u/${u._id}`} className="btn btn-sm btn-outline gap-1.5">
              <ExternalLink size={14} /> {t("Voir le profil")}
            </Link>
            {permissions.canModerate &&
              (blocked ? (
                <button className="btn btn-sm btn-secondary gap-1.5" onClick={() => run(() => adminApi.restore(u._id), t("Compte réactivé"))}>
                  <RotateCcw size={14} /> {t("Réactiver")}
                </button>
              ) : (
                <button className="btn btn-sm btn-danger gap-1.5" onClick={() => setSuspendOpen(true)}>
                  <UserX size={14} /> {t("Suspendre")}
                </button>
              ))}
            {permissions.canModerate && (
              <button className="btn btn-sm btn-outline gap-1.5" onClick={() => setConfirm("hide")}>
                <EyeOff size={14} /> {t("Masquer tous ses contenus")}
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            [t("Shouts"), stats.shouts],
            [t("Échos"), stats.comments],
            [t("Publications"), stats.posts],
            [t("Messages"), stats.messages],
            [t("Check-ins"), stats.checkins],
            [t("Signalé"), stats.reportsAgainst],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-surface-2 px-3 py-2.5">
              <p className="text-[12px] text-muted">{label}</p>
              <p className="font-display text-lg font-bold tabular-nums">{num(value)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel title={t("Shouts récents")} bodyClass="divide-y divide-line">
            {!recent.shouts.length && <p className="p-5 text-[14px] text-muted">{t("Aucun shout")}</p>}
            {recent.shouts.map((s) => {
              const e = getEmotion(s.emotion);
              return (
                <Link key={s._id} to={`/shout/${s._id}`} className="block px-5 py-3 hover:bg-surface-2/60">
                  <div className="mb-1 flex items-center gap-2 text-[12px] text-muted">
                    <span>{e.emoji} {e.label}</span>·<span>{timeAgo(s.createdAt)}</span>
                    {s.hidden && <span className="font-semibold">· {t("masqué")}</span>}
                    {s.reportsCount > 0 && <span className="font-semibold text-danger">· {t("{n} signalement(s)", { n: s.reportsCount })}</span>}
                  </div>
                  <p className="line-clamp-2 text-[14px]">{htmlToText(s.content) || "🎙️"}</p>
                </Link>
              );
            })}
          </Panel>

          <Panel title={t("Échos récents")} bodyClass="divide-y divide-line">
            {!recent.comments.length && <p className="p-5 text-[14px] text-muted">{t("Aucun écho")}</p>}
            {recent.comments.map((c) => (
              <Link key={c._id} to={`/shout/${c.shout}`} className="block px-5 py-3 hover:bg-surface-2/60">
                <p className="mb-1 text-[12px] text-muted">
                  {timeAgo(c.createdAt)}
                  {c.anonymous ? ` · ${t("anonyme")}` : ""}
                  {c.hidden ? ` · ${t("masqué")}` : ""}
                </p>
                <p className="line-clamp-2 text-[14px]">{c.content}</p>
              </Link>
            ))}
          </Panel>

          {recent.posts.length > 0 && (
            <Panel title={t("Publications récentes")}>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {recent.posts.map((p) => (
                  <Link key={p._id} to={`/post/${p._id}`} className="relative aspect-square overflow-hidden rounded-lg bg-surface-2">
                    {p.mediaType === "image" ? <img src={imageUrl(p.mediaUrl, 200)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span className="flex h-full items-center justify-center text-2xl">🎬</span>}
                    {p.hidden && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white"><EyeOff size={16} /></span>}
                  </Link>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          <Panel title={t("Informations")}>
            <dl className="divide-y divide-line">
              <Fact label={t("Inscription")} value={dateTime(u.createdAt)} />
              <Fact label={t("Dernière activité")} value={u.lastActiveAt ? timeAgo(u.lastActiveAt) : "—"} />
              <Fact label={t("Abonnés / abonnements")} value={`${num(u.followersCount)} / ${num(u.followingCount)}`} />
              <Fact label={t("Mineur")} value={u.isMinor === null ? t("Âge inconnu") : u.isMinor ? t("Oui") : t("Non")} />
              <Fact label={t("Langue · fuseau")} value={`${(u.language || "fr").toUpperCase()} · ${u.timezone}`} />
              <Fact label={t("Appareils (push)")} value={num(u.devices)} />
              <Fact label={t("Signalements faits")} value={num(stats.reportsFiled)} />
              <Fact label={t("Dernière humeur")} value={mood ? `${mood.emoji} ${mood.label}` : "—"} />
            </dl>
          </Panel>

          {permissions.canChangeRole && (
            <Panel title={t("Rôle")} subtitle={t("Les modérateurs traitent les signalements et suspendent les membres.")}>
              <div className="flex flex-wrap gap-2">
                {[
                  ["user", t("Membre")],
                  ["moderator", t("Modérateur")],
                  ["admin", t("Admin")],
                ].map(([r, label]) => (
                  <button key={r} className={`chip ${u.role === r ? "chip-active" : ""}`} onClick={() => u.role !== r && setConfirm(`role:${r}`)}>
                    {r !== "user" && <ShieldCheck size={13} />} {label}
                  </button>
                ))}
              </div>
            </Panel>
          )}

          <Panel title={t("Signalements reçus")} subtitle={t("{n} en attente", { n: stats.openAgainst })}>
            <BarList items={reasons} empty={t("Aucun signalement")} />
          </Panel>

          <Panel title={t("Historique de modération")} bodyClass="divide-y divide-line">
            {!history.length && <p className="p-5 text-[14px] text-muted">{t("Aucune action")}</p>}
            {history.map((h) => (
              <div key={h._id} className="px-5 py-3 text-[13px]">
                <p>
                  <b>{h.actor?.username || "—"}</b> · {t(AUDIT_LABELS[h.action] || h.action)}
                </p>
                {h.reason && <p className="text-muted">« {h.reason} »</p>}
                <p className="text-subtle">{dateTime(h.createdAt)}</p>
              </div>
            ))}
          </Panel>
        </div>
      </div>

      <SuspendSheet open={suspendOpen} target={u} onClose={() => setSuspendOpen(false)} onDone={() => reload(true)} />
      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          const action = confirm;
          setConfirm(null);
          if (action === "hide") run(() => adminApi.hideAllContent(u._id, ""), t("Contenus masqués"));
          else run(() => adminApi.setRole(u._id, action.split(":")[1]), t("Rôle mis à jour"));
        }}
        title={confirm === "hide" ? t("Masquer tous ses contenus ?") : t("Changer le rôle ?")}
        description={
          confirm === "hide"
            ? t("Ses shouts, échos et publications seront masqués. Tu pourras les restaurer un par un.")
            : t("Ce compte aura accès à la console avec les droits correspondants.")
        }
        confirmLabel={t("Confirmer")}
        danger={confirm === "hide"}
      />
    </>
  );
}
