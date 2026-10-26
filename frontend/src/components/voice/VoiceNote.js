// Messages vocaux façon messagerie : micro → enregistrement (60 s max) → envoi ou annulation.
import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUp, Mic, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import useRecorder from "../../hooks/useRecorder";
import { voiceApi } from "../../lib/api";
import { formatDuration } from "../../lib/format";
import { isOnline } from "../../lib/network";
import { vibrate } from "../../lib/sound";
import { t } from "../../i18n";
import Spinner from "../ui/Spinner";

export const MAX_VOICE_SECONDS = 60;

/** Enregistre puis dépose un vocal ; `send()` renvoie { audio, audioDuration } ou null. */
export function useVoiceNote() {
  const rec = useRecorder({ maxSeconds: MAX_VOICE_SECONDS });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (rec.error) toast.error(rec.error);
  }, [rec.error]);

  const start = useCallback(() => {
    if (!isOnline()) return toast.info(t("Connexion requise pour envoyer un vocal"));
    vibrate(10);
    rec.start();
  }, [rec]);

  const send = useCallback(async () => {
    const result = await rec.finish();
    rec.reset();
    if (!result?.file) return null;
    setUploading(true);
    try {
      const { url, duration } = await voiceApi.upload(result.file, result.seconds);
      return { audio: url, audioDuration: duration || result.seconds };
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setUploading(false);
    }
  }, [rec]);

  return { recording: rec.status === "recording", seconds: rec.seconds, uploading, start, cancel: rec.reset, send };
}

export function MicButton({ onClick, disabled, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink transition hover:bg-surface-3 active:scale-90 disabled:opacity-50 ${className}`}
      aria-label={t("Enregistrer un vocal")}
      title={t("Enregistrer un vocal")}
    >
      <Mic size={19} />
    </button>
  );
}

/** Barre affichée pendant l'enregistrement (remplace la zone de saisie). */
export function RecordingBar({ voice, onSend }) {
  const left = MAX_VOICE_SECONDS - voice.seconds;
  return (
    <div className="flex flex-1 items-center gap-2" role="status" aria-live="polite">
      <button type="button" onClick={voice.cancel} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-danger hover:bg-danger/10" aria-label={t("Annuler l'enregistrement")}>
        <Trash2 size={19} />
      </button>
      <div className="flex h-10 flex-1 items-center gap-2.5 rounded-full bg-danger/10 px-4 text-[14px] font-semibold text-danger">
        {voice.uploading ? (
          <>
            <Spinner size={14} /> {t("Envoi du vocal…")}
          </>
        ) : (
          <>
            <motion.span className="h-2.5 w-2.5 rounded-full bg-danger" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} />
            <span className="tabular-nums">{formatDuration(voice.seconds)}</span>
            <span className="ml-auto text-[12px] font-medium text-danger/80">{left <= 10 ? t("{n} s restantes", { n: left }) : t("Enregistrement…")}</span>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={onSend}
        disabled={voice.uploading}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:opacity-60"
        aria-label={t("Envoyer le vocal")}
      >
        <ArrowUp size={19} strokeWidth={2.6} />
      </button>
    </div>
  );
}
