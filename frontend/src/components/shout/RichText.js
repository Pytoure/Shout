import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { sanitizeHtml } from "../../lib/sanitize";
import { t } from "../../i18n";

/** Contenu HTML assaini, replié au-delà de `clamp` lignes avec « Afficher plus ». */
export default function RichText({ html, clamp = 0, className = "" }) {
  const clean = useMemo(() => sanitizeHtml(html), [html]);
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && clamp) setOverflowing(el.scrollHeight > el.clientHeight + 2);
  }, [clean, clamp]);

  if (!clean) return null;
  const clampStyle =
    clamp && !expanded
      ? { display: "-webkit-box", WebkitLineClamp: clamp, WebkitBoxOrient: "vertical", overflow: "hidden" }
      : undefined;

  return (
    <div className={className}>
      <div ref={ref} className="rich-text" style={clampStyle} dangerouslySetInnerHTML={{ __html: clean }} />
      {clamp > 0 && overflowing && !expanded && (
        <button
          className="mt-1 text-[15px] font-medium text-accent hover:underline"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(true);
          }}
        >
          {t("Afficher plus")}
        </button>
      )}
    </div>
  );
}
