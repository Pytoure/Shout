import { toast } from "react-toastify";
import { t } from "../i18n";

/** Prévient (une seule fois à l'écran) qu'une action partira au retour du réseau. */
export const notifyQueued = () =>
  toast(t("Hors ligne : ton action sera envoyée dès le retour du réseau"), { toastId: "offline-queued" });
