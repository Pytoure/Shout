// Confirmations façon WhatsApp sur mes messages : ✓ envoyé, ✓✓ distribué, ✓✓ bleu lu.
import React from "react";
import { Check, CheckCheck, Clock } from "lucide-react";
import { t } from "../../i18n";

const after = (a, b) => Boolean(a && b && new Date(a).getTime() >= new Date(b).getTime());

/** État d'un de mes messages selon les confirmations de l'autre personne (fonction pure, testée). */
export function messageStatus(m, receipts = {}) {
  if (m.pending || m.queued || m.uploading) return "pending";
  if (m.failed) return "failed";
  if (after(receipts.readAt, m.createdAt)) return "read";
  if (after(receipts.deliveredAt, m.createdAt) || after(receipts.readAt, m.createdAt)) return "delivered";
  return "sent";
}

/** Plus récente de deux dates (les confirmations n'avancent jamais en arrière). */
export const latest = (a, b) => (!a ? b || null : !b ? a : new Date(a) >= new Date(b) ? a : b);

const LABELS = { pending: "Envoi…", sent: "Envoyé", delivered: "Distribué", read: "Lu" };

export default function MessageStatus({ status }) {
  if (status === "failed") return null;
  const label = t(LABELS[status]);
  const Icon = status === "pending" ? Clock : status === "sent" ? Check : CheckCheck;
  return (
    <span className={`inline-flex ${status === "read" ? "text-sky-500" : "text-subtle"}`} title={label} aria-label={label} role="img">
      <Icon size={status === "pending" ? 12 : 15} strokeWidth={2.4} />
    </span>
  );
}
