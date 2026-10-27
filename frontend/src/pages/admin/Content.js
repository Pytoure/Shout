import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EyeOff, Flag, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import Avatar from "../../components/ui/Avatar";
import Confirm from "../../components/ui/Confirm";
import EmptyState from "../../components/ui/EmptyState";
import { adminApi } from "../../lib/api";
import { EMOTIONS, getEmotion } from "../../lib/constants";
import { htmlToText } from "../../lib/sanitize";
import { imageUrl } from "../../lib/media";
import { timeAgo } from "../../lib/format";
import { t } from "../../i18n";
import { ErrorNote, PageTitle, Pager, Panel, Segmented, SkeletonBlock, num, useAdminData } from "./ui";

const LINK = {
  shout: (i) => `/shout/${i._id}`,
  comment: (i) => `/shout/${i.shout}`,
  post: (i) => `/post/${i._id}`,
  circle: (i) => `/cercles/${i._id}`,
  circle_message: (i) => `/cercles/${i.circle}`,
  post_comment: (i) => `/videos?v=${i.post}`,
};

function preview(type, item) {
  if (type === "shout") return htmlToText(item.content) || "🎙️ " + t("Shout vocal");
  if (type === "post") return item.caption || t("Sans légende");
  if (type === "circle") return `${getEmotion(item.emotion).emoji} ${item.title}${item.status === "archived" ? ` · ${t("fermé")}` : ""}`;
  if (type === "circle_message") return item.text || "🎙️ " + t("Message vocal");
  return item.content || "🎙️ " + t("Écho vocal");
}

function Row({ type, item, onAction }) {
  const e = type === "shout" ? getEmotion(item.emotion) : null;
  return (
    <div className={`flex gap-3 px-5 py-3.5 ${item.hidden ? "bg-surface-2/50" : ""}`}>
      {type === "post" ? (
        <Link to={LINK.post(item)} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-2">
          {item.mediaType === "image" ? <img src={imageUrl(item.mediaUrl, 128)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span className="flex h-full items-center justify-center text-xl">🎬</span>}
        </Link>
      ) : (
        <Avatar user={item.author} size="sm" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
          {item.author && (
            <Link to={`/admin/users/${item.author._id}`} className="font-semibold text-ink hover:underline">
              {item.author.username}
            </Link>
          )}
          {e && <span>{e.emoji} {e.label}</span>}
          {item.anonymous && <span>{t("anonyme")}</span>}
          <span>{timeAgo(item.createdAt)}</span>
          {item.hidden && <span className="inline-flex items-center gap-1 font-semibold"><EyeOff size={12} /> {t("masqué")}</span>}
          {item.reportsCount > 0 && <span className="inline-flex items-center gap-1 font-semibold text-danger"><Flag size={12} /> {item.reportsCount}</span>}
        </div>
        <Link to={LINK[type](item)} className="mt-0.5 block">
          <p className="line-clamp-2 break-words text-[14px]">{preview(type, item)}</p>
        </Link>
      </div>
      <div className="flex shrink-0 items-start gap-1">
        {item.hidden ? (
          <button className="btn btn-sm btn-ghost !px-2" title={t("Restaurer")} aria-label={t("Restaurer")} onClick={() => onAction(item, "restore")}>
            <RotateCcw size={16} />
          </button>
        ) : (
          <button className="btn btn-sm btn-ghost !px-2" title={t("Masquer")} aria-label={t("Masquer")} onClick={() => onAction(item, "hide")}>
            <EyeOff size={16} />
          </button>
        )}
        <button className="btn btn-sm btn-ghost !px-2 text-danger" title={t("Supprimer")} aria-label={t("Supprimer")} onClick={() => onAction(item, "delete")}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export default function Content() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") || "shout";
  const status = params.get("status") || "all";
  const emotion = params.get("emotion") || "";
  const q = params.get("q") || "";
  const page = Number(params.get("page")) || 1;
  const [search, setSearch] = useState(q);
  const [confirm, setConfirm] = useState(null);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: "", ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  useEffect(() => {
    const id = setTimeout(() => search !== q && set({ q: search.trim() }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, error, reload, setData } = useAdminData(
    () => adminApi.content({ type, status: status === "all" ? "" : status, emotion: type === "shout" ? emotion : "", q, page }),
    [type, status, emotion, q, page]
  );

  const act = async (item, action) => {
    setData((d) => ({
      ...d,
      items: action === "delete" ? d.items.filter((x) => x._id !== item._id) : d.items.map((x) => (x._id === item._id ? { ...x, hidden: action === "hide", reportsCount: action === "restore" ? 0 : x.reportsCount } : x)),
    }));
    try {
      await adminApi.moderate(type, item._id, action);
    } catch (err) {
      toast.error(err.message);
      reload(true);
    }
  };

  return (
    <>
      <PageTitle title={t("Contenus")} description={t("Parcours, masque ou supprime n'importe quel contenu public. Les messages privés ne sont visibles que s'ils sont signalés.")} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          label={t("Type de contenu")}
          value={type}
          onChange={(v) => set({ type: v === "shout" ? "" : v, emotion: "" })}
          options={[
            { value: "shout", label: t("Shouts") },
            { value: "comment", label: t("Échos") },
            { value: "post", label: t("Publications") },
            { value: "circle", label: t("Cercles") },
            { value: "circle_message", label: t("Messages de cercle") },
            { value: "post_comment", label: t("Commentaires") },
          ]}
        />
        <select className="input h-9 w-auto py-0 text-[13px]" value={status} onChange={(e) => set({ status: e.target.value === "all" ? "" : e.target.value })} aria-label={t("Statut")}>
          <option value="all">{t("Tous")}</option>
          <option value="visible">{t("Visibles")}</option>
          <option value="hidden">{t("Masqués")}</option>
          <option value="reported">{t("Signalés")}</option>
        </select>
        {type === "shout" && (
          <select className="input h-9 w-auto py-0 text-[13px]" value={emotion} onChange={(e) => set({ emotion: e.target.value })} aria-label={t("Émotion")}>
            <option value="">{t("Toutes les émotions")}</option>
            {EMOTIONS.map((em) => (
              <option key={em.key} value={em.key}>{em.emoji} {em.label}</option>
            ))}
          </select>
        )}
        <label className="relative min-w-[200px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input className="input h-9 w-full pl-10 text-[14px]" placeholder={t("Rechercher dans le texte")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Rechercher dans le texte")} />
        </label>
      </div>

      <ErrorNote error={error} onRetry={reload} />
      <Panel bodyClass="">
        {!data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <SkeletonBlock key={i} className="h-16" />)}</div>
        ) : !data.items.length ? (
          <EmptyState emoji="🗂️" title={t("Aucun contenu")} description={t("Aucun contenu ne correspond à ces filtres.")} />
        ) : (
          <>
            <div className="divide-y divide-line">
              {data.items.map((item) => (
                <Row key={item._id} type={data.type} item={item} onAction={(i, a) => (a === "delete" ? setConfirm(i) : act(i, a))} />
              ))}
            </div>
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} />
          </>
        )}
      </Panel>
      {data && <p className="mt-2 text-[12px] text-subtle">{t("{n} élément(s)", { n: num(data.total) })}</p>}

      <Confirm
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          act(confirm, "delete");
          setConfirm(null);
        }}
        title={t("Supprimer définitivement ?")}
        description={t("Le contenu sera supprimé pour tout le monde. Cette action est irréversible et tracée.")}
        confirmLabel={t("Supprimer")}
        danger
      />
    </>
  );
}
