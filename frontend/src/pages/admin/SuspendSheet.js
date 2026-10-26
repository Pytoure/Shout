import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Sheet from "../../components/ui/Sheet";
import { useAuth } from "../../context/AuthContext";
import { adminApi } from "../../lib/api";
import { t } from "../../i18n";

const DURATIONS = [
  { days: 1, label: "24 heures" },
  { days: 7, label: "7 jours" },
  { days: 30, label: "30 jours" },
  { days: 0, label: "Définitivement", adminOnly: true },
];
const PRESETS = ["Harcèlement", "Discours haineux", "Spam", "Contenu sexuel", "Mise en danger d'autrui", "Usurpation d'identité"];

/** Suspension d'un compte : durée + raison obligatoire (tracée dans le journal d'audit). */
export default function SuspendSheet({ open, onClose, target, onDone }) {
  const { user } = useAuth();
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDays(7);
      setReason("");
    }
  }, [open]);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await adminApi.suspend(target._id, days, reason.trim());
      toast.success(res.message);
      onDone?.(res);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("Suspendre {name}", { name: target?.username || "" })}>
      <div className="space-y-5 px-6 pb-6 pt-2">
        <div>
          <p className="mb-2 text-[13px] font-semibold text-muted">{t("Durée")}</p>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.filter((d) => !d.adminOnly || user?.role === "admin").map((d) => (
              <button key={d.days} className={`chip ${days === d.days ? "chip-active" : ""}`} onClick={() => setDays(d.days)}>
                {t(d.label)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-muted">{t("Raison")}</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p} className="rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium hover:bg-surface-3" onClick={() => setReason(t(p))}>
                {t(p)}
              </button>
            ))}
          </div>
          <textarea
            className="input min-h-[80px] w-full resize-none py-2.5"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("Explique la décision (visible par l'équipe)")}
          />
        </div>
        <p className="text-[13px] text-muted">
          {days === 0
            ? t("Le compte ne pourra plus se connecter. Ses connexions en cours sont coupées immédiatement.")
            : t("Le compte ne pourra plus se connecter pendant cette durée. Ses connexions en cours sont coupées immédiatement.")}
        </p>
        <button className="btn btn-lg btn-danger w-full" disabled={busy || !reason.trim()} onClick={submit}>
          {days === 0 ? t("Désactiver le compte") : t("Suspendre le compte")}
        </button>
      </div>
    </Sheet>
  );
}
