import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Logo from "../ui/Logo";
import { t } from "../../i18n";
import AppShell from "./AppShell";

/** Page publique partageable : dans l'app si connecté, sinon cadre minimal avec appel à l'inscription. */
export default function MaybeShell({ children }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <AppShell>{children}</AppShell>;

  return (
    <div className="min-h-screen-d">
      <header className="glass sticky top-0 z-50 border-b border-line">
        <div className="mx-auto flex h-14 max-w-[600px] items-center justify-between px-4">
          <Link to="/"><Logo /></Link>
          <div className="flex gap-2">
            <Link to="/login" className="btn btn-outline btn-sm">{t("Connexion")}</Link>
            <Link to="/register" className="btn btn-primary btn-sm">{t("S'inscrire")}</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[600px] sm:border-x sm:border-line">{children}</main>
    </div>
  );
}
