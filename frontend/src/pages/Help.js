import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, HeartHandshake, Phone, ShieldAlert } from "lucide-react";
import MaybeShell from "../components/layout/MaybeShell";
import PageHeader from "../components/layout/PageHeader";
import { t } from "../i18n";
import { FIND_A_HELPLINE, HELPLINES, guessCountry } from "../lib/helplines";

export default function Help() {
  const [country, setCountry] = useState(() => guessCountry() || "");
  const info = HELPLINES[country];

  return (
    <MaybeShell>
      <PageHeader title={t("Besoin d'aide maintenant ?")} />
      <div className="space-y-5 px-4 py-6">
        <div className="rounded-2xl bg-danger/10 p-5">
          <ShieldAlert className="text-danger" size={26} />
          <p className="mt-3 font-display text-lg font-bold">{t("Si tu es en danger immédiat, appelle les secours.")}</p>
          <p className="mt-1 text-[15px] text-muted">
            {t("Tu n'as pas à traverser ça seul·e. Parler à quelqu'un, maintenant, peut vraiment aider.")}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="country">{t("Ton pays")}</label>
          <select id="country" className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">{t("Autre pays")}</option>
            {Object.entries(HELPLINES).map(([code, c]) => (
              <option key={code} value={code}>{c.name}</option>
            ))}
          </select>
        </div>

        {info ? (
          <div className="card divide-y divide-line">
            <div className="flex items-center justify-between p-4">
              <span className="font-semibold">{t("Urgences")}</span>
              <span className="font-mono text-[15px] font-bold">{info.emergency}</span>
            </div>
            {info.lines.map((l) => (
              <a key={l.phone} href={`tel:${l.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 p-4 transition hover:bg-surface-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-success/10 text-success"><Phone size={18} /></span>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">{t(l.label)}</span>
                  <span className="block font-mono text-[15px] text-muted">{l.phone}</span>
                </span>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-[15px] text-muted">{t("Contacte le numéro d'urgence de ton pays, ou trouve une ligne d'écoute gratuite ci-dessous.")}</p>
        )}

        <a href={FIND_A_HELPLINE} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-4 transition hover:bg-surface-2">
          <ExternalLink size={20} className="text-accent" />
          <span className="flex-1">
            <span className="block text-[15px] font-semibold">{t("Trouver une ligne d'écoute dans ton pays")}</span>
            <span className="block text-sm text-muted">findahelpline.com · {t("gratuit et confidentiel")}</span>
          </span>
        </a>

        <Link to="/meconfier" className="card flex items-center gap-3 p-4 transition hover:bg-surface-2">
          <HeartHandshake size={20} className="text-pink-500" />
          <span className="flex-1">
            <span className="block text-[15px] font-semibold">{t("Parler à quelqu'un sur Shout")}</span>
            <span className="block text-sm text-muted">{t("Une personne qui ressent la même chose, en anonyme")}</span>
          </span>
        </Link>

        <p className="text-center text-[12px] text-subtle">
          {t("Shout ne remplace pas un professionnel de santé. En cas de doute, n'attends pas pour demander de l'aide.")}
        </p>
      </div>
    </MaybeShell>
  );
}
