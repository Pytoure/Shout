import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Logo from "./ui/Logo";
import { t } from "../i18n";

/** Mise en page commune connexion / inscription. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-screen-d">
      <div className="relative hidden flex-1 overflow-hidden bg-[#0b0b10] lg:block">
        <img src="/shout.vision.png" alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-br from-pink-600/50 via-orange-500/20 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link to="/"><Logo className="text-white" /></Link>
          <div>
            <p className="font-display text-5xl font-extrabold leading-tight">{t("Libère ta voix.")}<br />{t("Trouve les tiens.")}</p>
            <p className="mt-4 max-w-md text-lg text-white/80">
              {t("Un espace bienveillant où chaque émotion compte. Partage, réagis, confie-toi.")}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10">
        <motion.div
          className="w-full max-w-[400px]"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Link to="/" className="mb-10 inline-block lg:hidden"><Logo /></Link>
          <h1 className="font-display text-[32px] font-extrabold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-[15px] text-muted">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      role="alert"
      className="mb-5 rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
    >
      {children}
    </motion.div>
  );
}

export function PasswordField({ value, onChange, show, onToggle, ...rest }) {
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        className="input pr-20"
        {...rest}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1.5 text-sm font-semibold text-muted hover:text-ink"
        aria-label={show ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}
      >
        {show ? t("Masquer") : t("Afficher")}
      </button>
    </div>
  );
}
