import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import EmotionPicker from "../components/mood/EmotionPicker";
import PageHeader from "../components/layout/PageHeader";
import Spinner from "../components/ui/Spinner";
import { locale, t } from "../i18n";
import { moodApi } from "../lib/api";
import { sendOrQueue } from "../lib/outbox";
import { getEmotion } from "../lib/constants";

export default function Checkin() {
  const navigate = useNavigate();
  const [emotion, setEmotion] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    moodApi
      .list(7)
      .then((res) => {
        setHistory(res.entries);
        if (res.today) {
          setEmotion(res.today.emotion);
          setNote(res.today.note || "");
        }
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    if (!emotion || saving) return;
    setSaving(true);
    try {
      const { queued } = await sendOrQueue({ method: "post", url: "/mood", data: { emotion, note } });
      toast(queued ? t("Vibe enregistrée, elle sera synchronisée au retour du réseau ✨") : t("Vibe enregistrée ✨"));
      const e = getEmotion(emotion);
      navigate(e.score <= -2 ? "/tchatche" : "/meteo", { replace: true });
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  };

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toLocaleDateString("en-CA");
    return { key, label: d.toLocaleDateString(locale, { weekday: "narrow" }), entry: history.find((h) => h.day === key) };
  });

  return (
    <AppShell>
      <PageHeader title={t("Vibe du jour")} subtitle={t("Privé · visible uniquement par toi")} />
      <div className="px-4 py-6">
        <h2 className="text-center font-display text-[26px] font-extrabold leading-tight">{t("C'est quoi ta vibe aujourd'hui ?")}</h2>
        <p className="mx-auto mt-2 max-w-sm text-center text-[15px] text-muted">
          {t("Un mot, une vibe : c'est tout ce qu'il faut.")}
        </p>

        <EmotionPicker className="mt-6" isActive={(k) => emotion === k} onSelect={setEmotion} />

        <label className="label mt-6" htmlFor="note">{t("Un mot pour toi (facultatif)")}</label>
        <textarea
          id="note"
          rows={3}
          maxLength={280}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("Ce qui a compté aujourd'hui…")}
          className="input resize-none"
        />
        <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-subtle"><Lock size={12} /> {t("Personne d'autre ne verra ta vibe du jour.")}</p>

        <button className="btn btn-primary btn-lg mt-6 w-full" disabled={!emotion || saving} onClick={save}>
          {saving ? <Spinner size={18} /> : t("Enregistrer")}
        </button>

        <div className="mt-8">
          <p className="label">{t("Tes 7 derniers jours")}</p>
          <div className="grid grid-cols-7 gap-2">
            {days.map((d) => (
              <div key={d.key} className="flex flex-col items-center gap-1">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-xl">
                  {d.entry ? getEmotion(d.entry.emotion).emoji : "·"}
                </span>
                <span className="text-[11px] uppercase text-subtle">{d.label}</span>
              </div>
            ))}
          </div>
          <Link to="/meteo" className="mt-4 block text-center text-[14px] font-semibold text-accent">{t("Voir Ma Météo en entier")}</Link>
        </div>
      </div>
    </AppShell>
  );
}
