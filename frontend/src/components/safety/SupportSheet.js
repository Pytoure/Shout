import React from "react";
import { useNavigate } from "react-router-dom";
import { HeartHandshake, LifeBuoy } from "lucide-react";
import { t } from "../../i18n";
import Sheet, { SheetAction } from "../ui/Sheet";

/** Proposé avec douceur après un shout difficile — jamais bloquant. */
export default function SupportSheet({ open, onClose }) {
  const navigate = useNavigate();
  const go = (to) => {
    onClose();
    navigate(to);
  };
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="px-6 pt-5 text-center">
        <p className="text-4xl">💛</p>
        <h2 className="mt-2 font-display text-xl font-bold">{t("Merci de l'avoir partagé")}</h2>
        <p className="mt-2 text-[15px] text-muted">
          {t("Ce que tu ressens compte. Si c'est trop lourd en ce moment, tu n'es pas obligé·e de rester seul·e avec ça.")}
        </p>
      </div>
      <div className="py-3">
        <SheetAction icon={HeartHandshake} label={t("Parler à quelqu'un maintenant")} description={t("En anonyme, avec une personne qui comprend")} onClick={() => go("/meconfier")} />
        <SheetAction icon={LifeBuoy} label={t("Lignes d'écoute et urgences")} description={t("Gratuites et confidentielles")} onClick={() => go("/aide")} />
      </div>
      <div className="px-5 pb-5">
        <button className="btn btn-ghost btn-md w-full" onClick={onClose}>{t("Ça va, merci")}</button>
      </div>
    </Sheet>
  );
}
