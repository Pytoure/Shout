import React, { useEffect, useState } from "react";
import { BellRing, Share, SquarePlus, X } from "lucide-react";
import { toast } from "react-toastify";
import { t } from "../../i18n";
import { enablePush, pushStatus } from "../../lib/push";
import Sheet from "../ui/Sheet";
import Spinner from "../ui/Spinner";

const DISMISS_KEY = "push:prompt:dismissed";
const DISMISS_DAYS = 7;

const recentlyDismissed = () => {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < DISMISS_DAYS * 86400000;
  } catch {
    return false;
  }
};

/** Explications pour iPhone : le push n'existe que si Shout est sur l'écran d'accueil. */
export function IosInstallSheet({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title={t("Recevoir les notifications sur iPhone")}>
      <ol className="space-y-4 px-5 pb-6 text-[15px]">
        <li className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2"><Share size={18} /></span>
          {t("Touche le bouton Partager de Safari")}
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2"><SquarePlus size={18} /></span>
          {t("Choisis « Sur l'écran d'accueil »")}
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2"><BellRing size={18} /></span>
          {t("Ouvre Shout depuis l'icône, puis active les notifications")}
        </li>
      </ol>
    </Sheet>
  );
}

/**
 * Invitation contextuelle à activer le push (jamais au premier lancement :
 * on la montre quand elle a du sens, ex. après une publication).
 * variant="card" : carte dans un fil ; variant="sheet" : feuille ouverte par le parent.
 */
export default function PushPrompt({ variant = "card", open, onClose, reason }) {
  const [status, setStatus] = useState(() => pushStatus());
  const [hidden, setHidden] = useState(recentlyDismissed);
  const [busy, setBusy] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => setStatus(pushStatus()), [open]);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
    onClose?.();
  };

  const activate = async () => {
    if (status === "ios_install") return setIosHelp(true);
    setBusy(true);
    const token = await enablePush();
    setBusy(false);
    setStatus(pushStatus());
    if (token) {
      toast(t("Notifications activées 🔔"));
      onClose?.();
      setHidden(true);
    } else if (pushStatus() === "denied") {
      toast(t("Les notifications sont bloquées. Autorise-les dans les réglages de ton navigateur."));
    }
  };

  const actionable = status === "ok" || status === "ios_install";
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent"><BellRing size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[16px] font-bold">{reason || t("Sois prévenu·e quand quelqu'un te répond")}</p>
          <p className="mt-0.5 text-[14px] text-muted">
            {status === "ios_install"
              ? t("Sur iPhone, ajoute d'abord Shout à ton écran d'accueil.")
              : t("Uniquement pour les échos, messages et personnes qui comptent. Jamais pendant tes heures calmes.")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-primary btn-sm" onClick={activate} disabled={busy}>
          {busy ? <Spinner size={14} /> : status === "ios_install" ? t("Comment faire ?") : t("Activer")}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={dismiss}>{t("Plus tard")}</button>
      </div>
      <IosInstallSheet open={iosHelp} onClose={() => setIosHelp(false)} />
    </>
  );

  if (variant === "sheet") {
    return (
      <Sheet open={Boolean(open) && actionable} onClose={dismiss}>
        <div className="px-5 pb-5 pt-4">{body}</div>
      </Sheet>
    );
  }

  if (hidden || !actionable) return null;
  return (
    <section className="relative border-b border-line px-4 py-4">
      <button className="icon-btn absolute right-2 top-2 h-8 w-8 text-subtle" onClick={dismiss} aria-label={t("Fermer")}><X size={16} /></button>
      {body}
    </section>
  );
}

export const shouldAskPush = () => pushStatus() === "ok" || (pushStatus() === "ios_install" && !recentlyDismissed());
