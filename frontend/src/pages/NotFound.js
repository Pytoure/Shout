import React from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "../components/ui/Logo";
import { t } from "../i18n";

export default function NotFound() {
  return (
    <div className="flex h-screen-d flex-col items-center justify-center px-8 text-center">
      <LogoMark size={56} />
      <h1 className="mt-6 font-display text-3xl font-extrabold">{t("Page introuvable")}</h1>
      <p className="mt-2 text-muted">{t("Ce lien est peut-être cassé ou la page a été supprimée.")}</p>
      <Link to="/" className="btn btn-primary btn-lg mt-8">{t("Retour à l'accueil")}</Link>
    </div>
  );
}
