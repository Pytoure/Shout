import React, { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "react-toastify";
import { t } from "../../i18n";
import { reportsApi } from "../../lib/api";
import Sheet from "../ui/Sheet";
import Spinner from "../ui/Spinner";

const REASONS = [
  { key: "harassment", label: "Harcèlement ou intimidation" },
  { key: "hate", label: "Propos haineux" },
  { key: "self_harm", label: "Quelqu'un est en danger (suicide, automutilation)" },
  { key: "minor_safety", label: "Mise en danger d'un mineur" },
  { key: "sexual", label: "Contenu sexuel" },
  { key: "spam", label: "Spam ou arnaque" },
  { key: "other", label: "Autre chose" },
];

/**
 * @param {{ open:boolean, onClose:Function, target:{type:string,id:string}|null, onDone?:Function }} props
 */
export default function ReportSheet({ open, onClose, target, onDone }) {
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const close = () => {
    setReason(null);
    setDetails("");
    onClose();
  };

  const submit = async () => {
    if (!reason || !target) return;
    setSending(true);
    try {
      const res = await reportsApi.create({ targetType: target.type, targetId: target.id, reason, details });
      toast(res.message);
      onDone?.(reason);
      close();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onClose={close} title={t("Signaler")}>
      <div className="px-5 pb-5">
        <p className="text-[14px] text-muted">
          {t("Ton signalement est anonyme. Pourquoi signales-tu ce contenu ?")}
        </p>
        <div className="mt-3 flex flex-col">
          {REASONS.map((r) => (
            <button
              key={r.key}
              onClick={() => setReason(r.key)}
              className="flex items-center justify-between border-b border-line py-3.5 text-left text-[15px] last:border-0"
              aria-pressed={reason === r.key}
            >
              {t(r.label)}
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${reason === r.key ? "border-accent bg-accent text-white" : "border-line"}`}>
                {reason === r.key && <Check size={13} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
        {reason === "self_harm" && (
          <a href="/aide" className="mt-3 block rounded-xl bg-danger/10 p-3 text-[14px] font-medium text-danger">
            {t("Si quelqu'un est en danger immédiat, contacte les secours. Voir les lignes d'écoute →")}
          </a>
        )}
        {reason && (
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value.slice(0, 500))}
            rows={2}
            placeholder={t("Précisions (facultatif)")}
            className="input mt-3 resize-none"
          />
        )}
        <button className="btn btn-danger btn-lg mt-4 w-full" disabled={!reason || sending} onClick={submit}>
          {sending ? <Spinner size={18} /> : t("Envoyer le signalement")}
        </button>
      </div>
    </Sheet>
  );
}
