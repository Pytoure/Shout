import React from "react";
import Sheet from "./Sheet";
import { t } from "../../i18n";

export default function Confirm({ open, onClose, onConfirm, title, description, confirmLabel = t("Confirmer"), danger = false }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="px-6 pb-6 pt-5 text-center">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {description && <p className="mt-2 text-[15px] text-muted">{description}</p>}
        <div className="mt-6 flex flex-col gap-2">
          <button className={`btn btn-lg ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button className="btn btn-lg btn-ghost" onClick={onClose}>
            {t("Annuler")}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
