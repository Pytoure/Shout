import React, { useEffect } from "react";
import useInView from "../hooks/useInView";
import Spinner from "./ui/Spinner";
import { t } from "../i18n";

/** Déclenche `onVisible` à l'approche du bas de la liste. */
export default function InfiniteSentinel({ onVisible, loading, hasMore, error, onRetry }) {
  const [ref, inView] = useInView({ rootMargin: "600px" });

  useEffect(() => {
    if (inView && hasMore && !loading && !error) onVisible();
  }, [inView, hasMore, loading, error, onVisible]);

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-[15px] text-muted">
        {error.message}
        <button className="btn btn-outline btn-sm" onClick={onRetry}>{t("Réessayer")}</button>
      </div>
    );
  }
  if (!hasMore) return null;
  return (
    <div ref={ref} className="flex justify-center py-8 text-muted">
      {loading && <Spinner />}
    </div>
  );
}
