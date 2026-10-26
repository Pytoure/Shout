import React, { useState } from "react";
import { BellRing, Megaphone, Send } from "lucide-react";
import { toast } from "react-toastify";
import Avatar from "../../components/ui/Avatar";
import Confirm from "../../components/ui/Confirm";
import { adminApi } from "../../lib/api";
import { t } from "../../i18n";
import { PageTitle, Panel, SkeletonBlock, dateTime, num, useAdminData } from "./ui";

const AUDIENCES = [
  { value: "all", label: "Tout le monde" },
  { value: "active30", label: "Actifs ces 30 jours" },
  { value: "active7", label: "Actifs ces 7 jours" },
];

export default function Announcements() {
  const { data, reload } = useAdminData(() => adminApi.announcements(), []);
  const [form, setForm] = useState({ title: "", message: "", link: "", audience: "all", push: false });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const send = async () => {
    setConfirm(false);
    setBusy(true);
    try {
      const res = await adminApi.announce({ ...form, link: form.link.trim() || undefined });
      toast.success(t("Annonce envoyée à {n} personne(s)", { n: num(res.recipients) }));
      setForm({ title: "", message: "", link: "", audience: "all", push: false });
      reload(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle title={t("Annonces")} description={t("Informe la communauté : nouveauté, maintenance, ressource d'aide. Avec parcimonie.")} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title={t("Nouvelle annonce")}>
          <div className="space-y-4">
            <input className="input w-full" maxLength={60} placeholder={t("Titre (facultatif)")} value={form.title} onChange={(e) => update({ title: e.target.value })} aria-label={t("Titre")} />
            <div>
              <textarea
                className="input min-h-[110px] w-full resize-none py-3"
                maxLength={280}
                placeholder={t("Ton message à la communauté")}
                value={form.message}
                onChange={(e) => update({ message: e.target.value })}
                aria-label={t("Message")}
              />
              <p className="mt-1 text-right text-[12px] text-subtle">{form.message.length}/280</p>
            </div>
            <input className="input w-full" placeholder={t("Lien interne (facultatif), ex. /checkin")} value={form.link} onChange={(e) => update({ link: e.target.value })} aria-label={t("Lien")} />
            <div>
              <p className="mb-2 text-[13px] font-semibold text-muted">{t("Destinataires")}</p>
              <div className="flex flex-wrap gap-2">
                {AUDIENCES.map((a) => (
                  <button key={a.value} className={`chip ${form.audience === a.value ? "chip-active" : ""}`} onClick={() => update({ audience: a.value })}>
                    {t(a.label)}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface-2 p-3">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" checked={form.push} onChange={(e) => update({ push: e.target.checked })} />
              <span className="text-[14px]">
                <span className="flex items-center gap-1.5 font-semibold"><BellRing size={14} /> {t("Envoyer aussi en notification push")}</span>
                <span className="text-muted">{t("Respecte les heures calmes de chacun. À réserver aux informations importantes.")}</span>
              </span>
            </label>
            <button className="btn btn-lg btn-primary w-full gap-2" disabled={busy || !form.message.trim()} onClick={() => setConfirm(true)}>
              <Send size={16} /> {t("Envoyer l'annonce")}
            </button>
          </div>
        </Panel>

        <Panel className="lg:col-span-2" title={t("Aperçu")}>
          <div className="flex gap-3 rounded-2xl border border-line p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
              <Megaphone size={18} />
            </span>
            <p className="text-[14px]">
              {form.title && <b>{form.title} — </b>}
              {form.message || <span className="text-subtle">{t("Ton message apparaîtra ici")}</span>}
            </p>
          </div>
        </Panel>
      </div>

      <Panel className="mt-4" title={t("Annonces envoyées")} bodyClass="divide-y divide-line">
        {!data ? (
          <div className="p-4"><SkeletonBlock className="h-16" /></div>
        ) : !data.length ? (
          <p className="p-5 text-[14px] text-muted">{t("Aucune annonce pour l'instant")}</p>
        ) : (
          data.map((a) => (
            <div key={a._id} className="flex gap-3 px-5 py-3.5">
              <Avatar user={a.actor} size="sm" />
              <div className="min-w-0 flex-1 text-[14px]">
                <p>
                  {a.meta?.title && <b>{a.meta.title} — </b>}
                  {a.meta?.message}
                </p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {a.actor?.username} · {dateTime(a.createdAt)} · {t("{n} destinataire(s)", { n: num(a.meta?.recipients) })}
                  {a.meta?.push ? ` · ${t("push")}` : ""}
                </p>
              </div>
            </div>
          ))
        )}
      </Panel>

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={send}
        title={t("Envoyer cette annonce ?")}
        description={t("Elle apparaîtra dans les notifications des destinataires. Impossible de l'annuler ensuite.")}
        confirmLabel={t("Envoyer")}
      />
    </>
  );
}
