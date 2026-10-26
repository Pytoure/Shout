import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { t } from "../../i18n";

/** En-tête collant et translucide (style X / Threads). */
export default function PageHeader({ title, subtitle, back = true, onBack, right, children, className = "" }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (onBack) return onBack();
    if (window.history.length > 1) navigate(-1);
    else navigate("/landing");
  };

  return (
    <header className={`glass sticky top-0 z-40 border-b border-line pt-safe ${className}`}>
      <div className="flex h-[53px] items-center gap-4 px-2 sm:px-4">
        {back && (
          <button className="icon-btn" onClick={goBack} aria-label={t("Retour")}>
            <ArrowLeft size={20} />
          </button>
        )}
        <div className={`min-w-0 flex-1 ${back ? "" : "pl-2"}`}>
          <h1 className="truncate font-display text-[19px] font-bold leading-tight">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
        </div>
        {right && <div className="flex items-center gap-1">{right}</div>}
      </div>
      {children}
    </header>
  );
}
