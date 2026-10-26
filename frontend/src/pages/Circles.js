import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Drama, Plus, Search, ShieldCheck, Users } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import Sheet from "../components/ui/Sheet";
import { Skeleton } from "../components/ui/Skeleton";
import Spinner from "../components/ui/Spinner";
import { circlesApi } from "../lib/api";
import { readCache, writeCache } from "../lib/cache";
import { EMOTIONS, getEmotion } from "../lib/constants";
import { timeAgo } from "../lib/format";
import { t, tp } from "../i18n";

const SUGGESTIONS = ["Stress des examens", "Rupture récente", "Loin de ma famille", "Nuits sans sommeil", "Premier job", "Deuil"];

function CircleCard({ circle }) {
  const e = getEmotion(circle.emotion);
  return (
    <Link to={`/cercles/${circle._id}`} className="flex gap-3.5 px-4 py-3.5 transition hover:bg-surface-2/60">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-[26px] ${e.tint}`} aria-hidden>
        {e.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-semibold">{circle.title}</p>
          {circle.isMember && <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent">{circle.isHost ? t("Hôte") : t("Membre")}</span>}
        </div>
        {circle.description && <p className="mt-0.5 line-clamp-1 text-[14px] text-muted">{circle.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
          <span className="flex items-center gap-1"><Users size={13} /> {circle.membersCount}/{circle.maxMembers}</span>
          {circle.online > 0 && (
            <span className="flex items-center gap-1 font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> {tp(circle.online, "{n} en ligne", "{n} en ligne")}
            </span>
          )}
          {circle.anonymous && <span className="flex items-center gap-1"><Drama size={13} /> {t("Anonyme")}</span>}
          <span>{t("Actif {time}", { time: timeAgo(circle.lastActivityAt) })}</span>
        </div>
      </div>
    </Link>
  );
}

export function CreateCircleSheet({ open, onClose }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", emotion: "stress", anonymous: true });
  const [busy, setBusy] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const circle = await circlesApi.create({ ...form, title: form.title.trim(), description: form.description.trim() });
      onClose();
      navigate(`/cercles/${circle._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("Créer un cercle")}>
      <form onSubmit={submit} className="max-h-[75vh] space-y-5 overflow-y-auto px-6 pb-6 pt-2">
        <div>
          <input
            className="input w-full"
            placeholder={t("Nom du cercle")}
            maxLength={60}
            value={form.title}
            onChange={(e) => update({ title: e.target.value })}
            aria-label={t("Nom du cercle")}
            autoFocus
          />
          {!form.title && (
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
              {SUGGESTIONS.map((s) => (
                <button type="button" key={s} className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium hover:bg-surface-3" onClick={() => update({ title: t(s) })}>
                  {t(s)}
                </button>
              ))}
            </div>
          )}
        </div>
        <textarea
          className="input min-h-[72px] w-full resize-none py-2.5"
          placeholder={t("De quoi parle-t-on ici ? (facultatif)")}
          maxLength={200}
          value={form.description}
          onChange={(e) => update({ description: e.target.value })}
          aria-label={t("Description")}
        />
        <div>
          <p className="mb-2 text-[13px] font-semibold text-muted">{t("L'émotion du cercle")}</p>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
            {EMOTIONS.map((em) => (
              <button
                type="button"
                key={em.key}
                onClick={() => update({ emotion: em.key })}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-medium transition ${form.emotion === em.key ? "bg-ink text-bg" : "bg-surface-2 hover:bg-surface-3"}`}
                aria-pressed={form.emotion === em.key}
              >
                <span className="text-xl">{em.emoji}</span>
                <span className="w-full truncate px-1">{em.label}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface-2 p-3">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={form.anonymous} onChange={(e) => update({ anonymous: e.target.checked })} />
          <span className="text-[14px]">
            <span className="flex items-center gap-1.5 font-semibold"><Drama size={15} /> {t("Cercle anonyme")}</span>
            <span className="text-muted">{t("Chacun apparaît comme « Membre 3 », sans pseudo ni photo. Idéal pour les sujets intimes.")}</span>
          </span>
        </label>
        <p className="flex gap-2 text-[13px] text-muted">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
          {t("Tu seras l'hôte : tu pourras rendre muet ou retirer un membre. 50 personnes maximum. Le cercle se ferme après 24 h sans message.")}
        </p>
        <button className="btn btn-lg btn-primary w-full" disabled={busy || form.title.trim().length < 3}>
          {busy ? <Spinner size={18} /> : t("Créer le cercle")}
        </button>
      </form>
    </Sheet>
  );
}

export default function Circles() {
  const [tab, setTab] = useState("discover");
  const [emotion, setEmotion] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const cacheKey = `circles:${tab}:${emotion}`;
  const [items, setItems] = useState(() => (!query ? readCache(cacheKey)?.data : null) || null);
  const location = useLocation();
  const [createOpen, setCreateOpen] = useState(Boolean(location.state?.create));

  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    let alive = true;
    if (!query) setItems(readCache(cacheKey)?.data || null);
    else setItems(null);
    circlesApi
      .list({ mine: tab === "mine" ? 1 : undefined, emotion: emotion || undefined, q: query || undefined })
      .then((list) => {
        if (!alive) return;
        setItems(list);
        if (!query) writeCache(cacheKey, list);
      })
      .catch((err) => alive && setItems((prev) => (err.offline && prev ? prev : [])));
    return () => {
      alive = false;
    };
  }, [tab, emotion, query, cacheKey]);

  return (
    <AppShell>
      <PageHeader
        title={t("Cercles")}
        subtitle={t("Parler avec des personnes qui vivent la même chose")}
        back={false}
        right={
          <button className="btn btn-sm btn-primary gap-1" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> {t("Créer")}
          </button>
        }
      >
        <div className="flex border-t border-line">
          {[
            ["discover", t("Découvrir")],
            ["mine", t("Mes cercles")],
          ].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} className="relative flex-1 py-3.5 text-[15px] font-semibold" aria-pressed={tab === key}>
              <span className={tab === key ? "text-ink" : "text-muted"}>{label}</span>
              {tab === key && <motion.span layoutId="circles-tab" className="absolute inset-x-0 bottom-0 mx-auto h-1 w-14 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="space-y-2 border-b border-line px-4 py-3">
        <label className="relative block">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input className="input h-10 w-full pl-10" placeholder={t("Rechercher un cercle")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("Rechercher un cercle")} />
        </label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <button className={`chip shrink-0 ${!emotion ? "chip-active" : ""}`} onClick={() => setEmotion("")}>{t("Tous")}</button>
          {EMOTIONS.filter((e) => e.key !== "autre").map((e) => (
            <button key={e.key} className={`chip shrink-0 ${emotion === e.key ? "chip-active" : ""}`} onClick={() => setEmotion(emotion === e.key ? "" : e.key)}>
              {e.emoji} {e.label}
            </button>
          ))}
        </div>
      </div>

      {!items ? (
        <div className="divide-y divide-line">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex gap-3.5 px-4 py-3.5">
              <Skeleton className="h-14 w-14 rounded-2xl" />
              <div className="flex-1 space-y-2 py-1"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div>
            </div>
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState
          emoji="🫂"
          title={tab === "mine" ? t("Tu n'as rejoint aucun cercle") : t("Aucun cercle pour l'instant")}
          description={t("Crée le premier : quelqu'un vit sûrement la même chose que toi en ce moment.")}
          action={<button className="btn btn-md btn-primary" onClick={() => setCreateOpen(true)}>{t("Créer un cercle")}</button>}
        />
      ) : (
        <div className="divide-y divide-line">
          {items.map((c) => <CircleCard key={c._id} circle={c} />)}
        </div>
      )}

      <CreateCircleSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </AppShell>
  );
}
