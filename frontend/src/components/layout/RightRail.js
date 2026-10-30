import React from "react";
import { Link } from "react-router-dom";
import { ChartSpline, HeartHandshake, LifeBuoy, ShieldCheck } from "lucide-react";
import { t } from "../../i18n";

export default function RightRail() {
  return (
    <aside className="sticky top-0 hidden h-screen-d w-[340px] shrink-0 flex-col gap-4 overflow-y-auto px-6 py-4 lg:flex">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-pink-500/10 via-orange-400/10 to-amber-300/10 p-5">
        <HeartHandshake className="mb-3 text-pink-500" size={28} />
        <h2 className="font-display text-lg font-bold">{t("Envie de tchatcher ?")}</h2>
        <p className="mt-1 text-[15px] text-muted">
          {t("Discute en toute discrétion avec quelqu'un sur la même vibe que toi.")}
        </p>
        <Link to="/tchatche" className="btn btn-primary btn-md mt-4">{t("Tchatche")}</Link>
      </div>

      <div className="card p-5">
        <ChartSpline className="mb-3 text-accent" size={26} />
        <h2 className="font-display text-lg font-bold">{t("Ta Météo")}</h2>
        <p className="mt-1 text-[15px] text-muted">{t("Ta semaine en un coup d'œil : soleil, nuages ou orages.")}</p>
        <Link to="/meteo" className="btn btn-outline btn-md mt-4">{t("Voir Ma Météo")}</Link>
      </div>

      <Link to="/aide" className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3 text-[14px] font-semibold transition hover:bg-surface-2">
        <LifeBuoy size={18} className="text-danger" /> {t("Besoin d'aide maintenant ?")}
      </Link>

      <div className="flex items-start gap-3 px-1 text-[13px] text-subtle">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
        <p>{t("Les conversations « Tchatche » sont anonymes par défaut et s'effacent toutes seules après 24 h.")}</p>
      </div>
      <p className="px-1 text-[13px] text-subtle">© {new Date().getFullYear()} Shout · {t("Human first social media")}</p>
    </aside>
  );
}
