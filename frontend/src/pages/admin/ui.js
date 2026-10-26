// Briques de la console d'administration : tuiles KPI, panneaux, graphiques, badges, pagination.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Ban, CheckCircle2, ChevronLeft, ChevronRight, Clock3, RefreshCw, Shield, ShieldCheck } from "lucide-react";
import { locale, t } from "../../i18n";

// ---------------------------------------------------------------- Données
/** Charge une ressource admin, avec rafraîchissement manuel ou périodique. */
export function useAdminData(fetcher, deps = [], { interval } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const ref = useRef(fetcher);
  ref.current = fetcher;

  const load = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    return ref
      .current()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
    if (!interval) return undefined;
    const id = setInterval(() => document.visibilityState === "visible" && load(true), interval);
    return () => clearInterval(id);
  }, [load, interval]);

  return { data, error, loading, reload: load, setData };
}

// ---------------------------------------------------------------- Formats
const nf = new Intl.NumberFormat(locale);
const cf = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
export const compact = (n) => cf.format(n);
export const num = (n) => (n === null || n === undefined ? "—" : nf.format(n));
export const pct = (n) => (n === null || n === undefined ? "—" : `${nf.format(n)} %`);
export const shortDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short" });
export const dateTime = (d) => (d ? new Date(d).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
export function duration(minutes) {
  if (minutes === null || minutes === undefined) return "—";
  if (minutes < 60) return t("{n} min", { n: Math.round(minutes) });
  if (minutes < 48 * 60) return t("{n} h", { n: Math.round(minutes / 60) });
  return t("{n} j", { n: Math.round(minutes / 1440) });
}
export function bytes(n) {
  if (!n && n !== 0) return "—";
  const u = ["o", "Ko", "Mo", "Go"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(v < 10 && i ? 1 : 0)} ${u[i]}`;
}

// ---------------------------------------------------------------- Mise en page
export function PageTitle({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-[14px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, actions, children, className = "", bodyClass = "p-5" }) {
  return (
    <section className={`card overflow-hidden ${className}`}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

/** Tuile KPI : valeur principale, variation vs période précédente, contexte. */
export function StatTile({ label, value, change, hint, inverse = false, tone }) {
  const up = change > 0;
  const good = change === 0 || change === null || change === undefined ? null : inverse ? !up : up;
  return (
    <div className={`card p-4 ${tone === "critical" ? "border-danger/40 bg-danger/5" : ""}`}>
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-1.5 font-display text-[28px] font-extrabold leading-none tracking-tight tabular-nums">{value}</p>
      <div className="mt-2 flex min-h-[20px] flex-wrap items-center gap-x-2 text-[12px]">
        {change !== undefined && change !== null && (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${good === null ? "text-muted" : good ? "text-success" : "text-danger"}`}>
            {up ? <ArrowUpRight size={14} /> : change < 0 ? <ArrowDownRight size={14} /> : null}
            {change > 0 ? "+" : ""}
            {num(change)} %
          </span>
        )}
        {hint && <span className="text-subtle">{hint}</span>}
      </div>
    </div>
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 rounded-full px-3.5 text-[13px] font-semibold transition ${value === o.value ? "bg-bg text-ink shadow-card" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RefreshButton({ onClick, loading }) {
  return (
    <button className="btn btn-sm btn-outline gap-1.5" onClick={() => onClick()} disabled={loading} aria-label={t("Actualiser")}>
      <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> {t("Actualiser")}
    </button>
  );
}

export function Pager({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return <p className="px-5 py-3 text-[13px] text-muted">{t("{n} résultat(s)", { n: num(total) })}</p>;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-muted">
      <span>{t("{from}–{to} sur {total}", { from: num((page - 1) * pageSize + 1), to: num(Math.min(page * pageSize, total)), total: num(total) })}</span>
      <div className="flex gap-1">
        <button className="btn btn-sm btn-ghost !px-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("Page précédente")}>
          <ChevronLeft size={16} />
        </button>
        <button className="btn btn-sm btn-ghost !px-2" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("Page suivante")}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-[14px]">
      <span className="flex items-center gap-2 text-danger">
        <AlertTriangle size={16} /> {error}
      </span>
      {onRetry && (
        <button className="btn btn-sm btn-outline" onClick={() => onRetry()}>
          {t("Réessayer")}
        </button>
      )}
    </div>
  );
}

export const SkeletonBlock = ({ className = "h-24" }) => <div className={`animate-pulse rounded-2xl bg-surface-2 ${className}`} />;

// ---------------------------------------------------------------- Badges (statut = icône + libellé, jamais la couleur seule)
const STATUS = {
  active: { label: "Actif", icon: CheckCircle2, cls: "bg-success/10 text-success" },
  suspended: { label: "Suspendu", icon: Clock3, cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  banned: { label: "Désactivé", icon: Ban, cls: "bg-danger/10 text-danger" },
};
export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.active;
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${s.cls}`}>
      <Icon size={12} /> {t(s.label)}
    </span>
  );
}

const ROLES = { admin: { label: "Admin", icon: ShieldCheck }, moderator: { label: "Modérateur", icon: Shield } };
export function RoleBadge({ role }) {
  const r = ROLES[role];
  if (!r) return null;
  const Icon = r.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[12px] font-semibold text-accent">
      <Icon size={12} /> {t(r.label)}
    </span>
  );
}

// ---------------------------------------------------------------- Graphiques (une seule série par graphique, couleur d'accent)
const ACCENT = "rgb(var(--accent))";
const GRID = "rgb(var(--line))";
const TICK = { fill: "rgb(var(--subtle))", fontSize: 11 };

function ChartTooltip({ active, payload, label, format = num, labelFormat = shortDay, unit = "" }) {
  if (!active || !payload?.length) return null;
  const v = payload[0].value;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[12px] shadow-pop">
      <p className="text-muted">{labelFormat(label)}</p>
      <p className="mt-0.5 font-display text-[15px] font-bold tabular-nums text-ink">
        {v === null || v === undefined ? t("Pas de données") : `${format(v)}${unit}`}
      </p>
    </div>
  );
}

export function TrendChart({ data, height = 180, label }) {
  const id = `g-${label.replace(/\W/g, "")}`;
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACCENT} stopOpacity={0.22} />
              <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="0" />
          <XAxis dataKey="day" tickFormatter={shortDay} tick={TICK} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={TICK} axisLine={false} tickLine={false} width={48} tickFormatter={compact} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: GRID, strokeWidth: 1 }} />
          <Area type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "rgb(var(--surface))" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Climat émotionnel : valence moyenne de -3 à +2, la ligne 0 sépare le positif du difficile. */
export function ValenceChart({ data, height = 200 }) {
  return (
    <div style={{ height }} role="img" aria-label={t("Climat émotionnel")}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={shortDay} tick={TICK} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis domain={[-3, 2]} ticks={[-3, -2, -1, 0, 1, 2]} tick={TICK} axisLine={false} tickLine={false} width={44} />
          <ReferenceLine y={0} stroke="rgb(var(--subtle))" strokeDasharray="4 4" />
          <Tooltip content={<ChartTooltip format={(v) => (v > 0 ? `+${v}` : v)} />} cursor={{ stroke: GRID }} />
          <Line type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2} dot={false} connectNulls activeDot={{ r: 4, strokeWidth: 2, stroke: "rgb(var(--surface))" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniBars({ data, dataKey, height = 80, label }) {
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
          <XAxis dataKey="minutesAgo" hide />
          <Tooltip
            content={<ChartTooltip labelFormat={(m) => (m === 0 ? t("5 dernières minutes") : t("il y a {n} min", { n: m }))} />}
            cursor={{ fill: "rgb(var(--surface-2))" }}
          />
          <Bar dataKey={dataKey} fill={ACCENT} radius={[4, 4, 0, 0]} minPointSize={2} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barres horizontales étiquetées (répartition) : lisibles sans légende ni palette. */
export function BarList({ items, total, empty }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-6 text-center text-[14px] text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} title={`${i.label} : ${num(i.value)}`}>
          <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 font-medium">
              {i.icon && <span aria-hidden>{i.icon}</span>}
              <span className="truncate">{i.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-muted">
              {num(i.value)}
              {total ? <span className="ml-1.5 text-subtle">{Math.round((i.value / total) * 100)} %</span> : null}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
