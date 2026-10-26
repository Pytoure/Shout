import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff, Wifi } from "lucide-react";
import { t, tp } from "../i18n";
import { useNetwork } from "../lib/network";
import { pendingCount } from "../lib/outbox";

/** Bandeau discret : hors ligne (avec actions en attente) puis « de retour en ligne ». */
export default function NetworkBanner() {
  const { online } = useNetwork();
  const [pending, setPending] = useState(pendingCount);
  const [backOnline, setBackOnline] = useState(false);
  const wasOffline = useRef(!online);

  useEffect(() => {
    const onChange = (e) => setPending(e.detail ?? pendingCount());
    window.addEventListener("shout:outbox", onChange);
    return () => window.removeEventListener("shout:outbox", onChange);
  }, []);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (wasOffline.current) {
      wasOffline.current = false;
      setBackOnline(true);
      const id = setTimeout(() => setBackOnline(false), 2500);
      return () => clearTimeout(id);
    }
  }, [online]);

  const show = !online || backOnline;
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          role="status"
          className={`fixed inset-x-0 top-0 z-[300] flex items-center justify-center gap-2 px-4 pb-1.5 pt-safe text-[13px] font-semibold text-white ${online ? "bg-success" : "bg-ink"}`}
          style={{ paddingTop: "max(env(safe-area-inset-top), 6px)" }}
        >
          {online ? <Wifi size={14} /> : <CloudOff size={14} />}
          {online
            ? t("De retour en ligne")
            : pending > 0
            ? tp(pending, "Hors ligne · {n} action en attente d'envoi", "Hors ligne · {n} actions en attente d'envoi")
            : t("Hors ligne · tu vois les dernières données enregistrées")}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
