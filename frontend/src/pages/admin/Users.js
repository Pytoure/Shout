import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Flag, Search } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import EmptyState from "../../components/ui/EmptyState";
import { adminApi } from "../../lib/api";
import { timeAgo } from "../../lib/format";
import { t } from "../../i18n";
import { ErrorNote, PageTitle, Pager, Panel, RoleBadge, SkeletonBlock, StatusBadge, num, useAdminData } from "./ui";

export default function Users() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const status = params.get("status") || "";
  const role = params.get("role") || "";
  const sort = params.get("sort") || "recent";
  const page = Number(params.get("page")) || 1;
  const [search, setSearch] = useState(q);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: "", ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  // Recherche au fil de la frappe, sans requête à chaque touche.
  useEffect(() => {
    const id = setTimeout(() => search !== q && set({ q: search.trim() }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, error, reload } = useAdminData(() => adminApi.users({ q, status, role, sort, page }), [q, status, role, sort, page]);

  return (
    <>
      <PageTitle title={t("Utilisateurs")} description={data ? t("{n} compte(s) correspondant(s)", { n: num(data.total) }) : t("Recherche, statut et historique de chaque compte")} />

      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            className="input h-10 w-full pl-10"
            placeholder={t("Nom, e-mail, téléphone ou identifiant")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t("Rechercher un utilisateur")}
          />
        </label>
        <select className="input h-10 w-auto py-0 text-[14px]" value={status} onChange={(e) => set({ status: e.target.value })} aria-label={t("Statut")}>
          <option value="">{t("Tous les statuts")}</option>
          <option value="active">{t("Actif")}</option>
          <option value="suspended">{t("Suspendu")}</option>
          <option value="banned">{t("Désactivé")}</option>
        </select>
        <select className="input h-10 w-auto py-0 text-[14px]" value={role} onChange={(e) => set({ role: e.target.value })} aria-label={t("Rôle")}>
          <option value="">{t("Tous les rôles")}</option>
          <option value="user">{t("Membre")}</option>
          <option value="moderator">{t("Modérateur")}</option>
          <option value="admin">{t("Admin")}</option>
        </select>
        <select className="input h-10 w-auto py-0 text-[14px]" value={sort} onChange={(e) => set({ sort: e.target.value === "recent" ? "" : e.target.value })} aria-label={t("Trier")}>
          <option value="recent">{t("Plus récents")}</option>
          <option value="active">{t("Dernière activité")}</option>
          <option value="name">{t("Nom (A-Z)")}</option>
        </select>
      </div>

      <ErrorNote error={error} onRetry={reload} />
      <Panel bodyClass="">
        {!data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <SkeletonBlock key={i} className="h-12" />)}</div>
        ) : !data.items.length ? (
          <EmptyState emoji="🔎" title={t("Aucun résultat")} description={t("Essaie un autre nom ou retire des filtres.")} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[14px]">
                <thead className="border-b border-line text-[12px] uppercase tracking-wide text-subtle">
                  <tr>
                    <th className="px-5 py-3 font-semibold">{t("Compte")}</th>
                    <th className="px-3 py-3 font-semibold">{t("Statut")}</th>
                    <th className="px-3 py-3 font-semibold">{t("Inscription")}</th>
                    <th className="px-3 py-3 font-semibold">{t("Dernière activité")}</th>
                    <th className="px-3 py-3 text-right font-semibold">{t("Abonnés")}</th>
                    <th className="px-5 py-3 text-right font-semibold">{t("Signalements")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((u) => (
                    <tr key={u._id} className="border-b border-line last:border-0 hover:bg-surface-2/60">
                      <td className="px-5 py-2.5">
                        <Link to={`/admin/users/${u._id}`} className="flex items-center gap-3">
                          <span className="relative">
                            <Avatar user={u} size="sm" />
                            {u.online && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-success ring-2 ring-surface" title={t("En ligne")} />}
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 font-semibold">
                              {u.username} <RoleBadge role={u.role} />
                            </span>
                            <span className="block truncate text-[12px] text-muted">{u.emailOrPhone}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5"><StatusBadge status={u.status} /></td>
                      <td className="px-3 py-2.5 text-muted">{timeAgo(u.createdAt)}</td>
                      <td className="px-3 py-2.5 text-muted">{u.online ? t("En ligne") : u.lastActiveAt ? timeAgo(u.lastActiveAt) : "—"}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{num(u.followersCount)}</td>
                      <td className="px-5 py-2.5 text-right">
                        {u.openReports ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-danger">
                            <Flag size={13} /> {u.openReports}
                          </span>
                        ) : (
                          <span className="text-subtle">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} />
          </>
        )}
      </Panel>
    </>
  );
}
