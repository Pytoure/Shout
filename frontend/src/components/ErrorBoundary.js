import React from "react";
import { LogoMark } from "./ui/Logo";
import { t } from "../i18n";

export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary:", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    // Après un déploiement, un ancien chunk peut manquer : un simple rechargement suffit.
    const isChunkError = /Loading chunk|ChunkLoadError|dynamically imported module/i.test(this.state.error?.message || "");

    return (
      <div className="flex h-screen-d flex-col items-center justify-center px-8 text-center">
        <LogoMark size={56} />
        <h1 className="mt-6 font-display text-2xl font-bold">
          {isChunkError ? t("Une nouvelle version est disponible") : t("Oups, quelque chose s'est mal passé")}
        </h1>
        <p className="mt-2 max-w-sm text-muted">
          {isChunkError ? t("Recharge la page pour profiter des dernières améliorations.") : t("Ce n'est pas toi, c'est nous. Recharge la page pour continuer.")}
        </p>
        <button className="btn btn-primary btn-lg mt-8" onClick={() => window.location.reload()}>
          {t("Recharger")}
        </button>
      </div>
    );
  }
}
