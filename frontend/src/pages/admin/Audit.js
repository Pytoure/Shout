import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import EmptyState from "../../components/ui/EmptyState";
import { adminApi } from "../../lib/api";
import { t } from "../../i18n";
import { ErrorNote, PageTitle, Pager, Panel, RoleBadge, SkeletonBlock, dateTime, useAdminData } from "./ui";

export const AUDIT_LABELS = {
  "user.suspend": "a suspendu un compte",
  "user.ban": "a désactivé un compte",
  "user.restore": "a réactivé un compte",
  "user.role": "a changé un rôle",
  "user.hide_all": "a masqué tous les contenus d'un compte",
  "content.hide": "a masqué un contenu",
  "content.restore": "a restauré un contenu",
  "content.delete": "a supprimé un contenu",
  "report.dismiss": "a classé un signalement",
  "report.hide": "a masqué un contenu signalé",
  "report.restore": "a restauré un contenu signalé",
  "report.delete": "a supprimé un contenu signalé",
  announce: "a envoyé une annonce",
};
const FILTERS = [
  ["", "Tout"],
  ["user.", "Comptes"],
  ["content.", "Contenus"],
  ["report.", "Signalements"],
  ["announce", "Annonces"],
];
const TARGET_LINK = { user: (id) => `/admin/users/${id}`, shout: (id) => `/shout/${id}`, post: (id) => `/post/${id}` };

function details(item) {
  const m = item.meta || {};
  if (item.action === "user.role") return t("{from} → {to}", { from: m.from, to: m.to });
  if (item.action === "user.suspend") return t("{n} jour(s)", { n: m.days });
  if (item.action === "user.hide_all") return t("{n} contenu(s)", { n: m.hidden });
  if (item.action === "announce") return t("{n} destinataire(s)", { n: m.recipients });
  return null;
}

export default function Audit() {
  const [params, setParams] = useSearchParams();
  const action = params.get("action") || "";
  const page = Number(params.get("page")) || 1;
  const { data, error, reload } = useAdminData(() => adminApi.audit({ action, page }), [action, page]);
  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: "", ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageTitle title={t("Journal d'audit")} description={t("Chaque décision de l'équipe est tracée : qui, quoi, quand et pourquoi.")} />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {FILTERS.map(([value, label]) => (
          <button key={label} className={`chip shrink-0 ${action === value ? "chip-active" : ""}`} onClick={() => set({ action: value })}>
            {t(label)}
          </button>
        ))}
      </div>
      <ErrorNote error={error} onRetry={reload} />
      <Panel bodyClass="">
        {!data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <SkeletonBlock key={i} className="h-14" />)}</div>
        ) : !data.items.length ? (
          <EmptyState emoji="📜" title={t("Journal vide")} description={t("Les actions de modération apparaîtront ici.")} />
        ) : (
          <>
            <ol className="divide-y divide-line">
              {data.items.map((item) => {
                const link = item.targetId && TARGET_LINK[item.targetType]?.(item.targetId);
                const extra = details(item);
                return (
                  <li key={item._id} className="flex gap-3 px-5 py-3.5">
                    <Avatar user={item.actor} size="sm" />
                    <div className="min-w-0 flex-1 text-[14px]">
                      <p>
                        <b>{item.actor?.username || "—"}</b> <RoleBadge role={item.actor?.role} /> {t(AUDIT_LABELS[item.action] || item.action)}
                        {item.targetLabel && (
                          <>
                            {" · "}
                            {link ? (
                              <Link to={link} className="font-semibold hover:underline">{item.targetLabel}</Link>
                            ) : (
                              <span className="font-semibold">{item.targetLabel}</span>
                            )}
                          </>
                        )}
                      </p>
                      {(item.reason || extra) && (
                        <p className="mt-0.5 text-[13px] text-muted">
                          {extra}
                          {extra && item.reason ? " · " : ""}
                          {item.reason ? `« ${item.reason} »` : ""}
                        </p>
                      )}
                    </div>
                    <time className="shrink-0 text-[12px] text-subtle" dateTime={item.createdAt}>{dateTime(item.createdAt)}</time>
                  </li>
                );
              })}
            </ol>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} />
          </>
        )}
      </Panel>
    </>
  );
}
