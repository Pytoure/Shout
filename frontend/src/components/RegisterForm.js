import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { authApi } from "../lib/api";
import { GENDERS } from "../lib/constants";
import GoogleSignIn, { OrDivider } from "./GoogleSignIn";
import AuthLayout, { FormError, PasswordField } from "./AuthLayout";
import Spinner from "./ui/Spinner";
import { t } from "../i18n";

const ageFrom = (date) => (date ? (Date.now() - new Date(date).getTime()) / (365.25 * 24 * 3600 * 1000) : null);

export default function RegisterForm() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ username: "", emailOrPhone: "", birthDate: "", gender: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const issues = useMemo(() => {
    const age = ageFrom(form.birthDate);
    return {
      username: form.username && form.username.trim().length < 2 ? t("Au moins 2 caractères") : "",
      birthDate: age !== null && age < 13 ? t("Tu dois avoir au moins 13 ans") : "",
      password: form.password && form.password.length < 6 ? t("Au moins 6 caractères") : "",
    };
  }, [form]);

  const canSubmit =
    form.username.trim().length >= 2 &&
    form.emailOrPhone.trim() &&
    form.birthDate &&
    !issues.birthDate &&
    form.gender &&
    form.password.length >= 6 &&
    !loading;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      const session = await authApi.register({ ...form, username: form.username.trim(), emailOrPhone: form.emailOrPhone.trim() });
      login(session);
      navigate("/landing", { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const maxDate = new Date().toISOString().split("T")[0];

  return (
    <AuthLayout
      title={t("Rejoins Shout")}
      subtitle={t("Ton espace pour t'exprimer librement, en toute sécurité.")}
      footer={<>{t("Déjà membre ?")} <Link to="/login" className="font-semibold text-accent hover:underline">{t("Connecte-toi")}</Link></>}
    >
      <FormError>{error}</FormError>
      <GoogleSignIn onError={setError} />
      <OrDivider />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="username" className="label">{t("Nom d'utilisateur")}</label>
          <input id="username" name="username" className="input" autoComplete="nickname" maxLength={30} value={form.username} onChange={onChange} autoFocus />
          {issues.username ? (
            <p className="mt-1.5 text-[13px] text-danger">{issues.username}</p>
          ) : (
            <p className="mt-1.5 text-[13px] text-subtle">{t("Visible par tous. Un pseudo suffit, pas besoin de ton vrai nom.")}</p>
          )}
        </div>
        <div>
          <label htmlFor="emailOrPhone" className="label">{t("Email ou téléphone")}</label>
          <input id="emailOrPhone" name="emailOrPhone" className="input" autoComplete="email" inputMode="email" autoCapitalize="none" value={form.emailOrPhone} onChange={onChange} />
        </div>
        <div>
          <label htmlFor="birthDate" className="label">{t("Date de naissance")}</label>
          <input id="birthDate" name="birthDate" type="date" max={maxDate} className="input" value={form.birthDate} onChange={onChange} />
          {issues.birthDate ? (
            <p className="mt-1.5 text-[13px] text-danger">{issues.birthDate}</p>
          ) : (
            <p className="mt-1.5 text-[13px] text-subtle">{t("Elle ne sera pas affichée publiquement.")}</p>
          )}
        </div>
        <div>
          <span className="label">{t("Genre")}</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {GENDERS.map((g) => (
              <button
                type="button"
                key={g.key}
                role="radio"
                aria-checked={form.gender === g.key}
                onClick={() => setForm((f) => ({ ...f, gender: g.key }))}
                className={`flex h-12 items-center justify-center gap-1.5 rounded-xl border text-[15px] font-medium transition ${
                  form.gender === g.key ? "border-ink bg-ink text-bg" : "border-line hover:bg-surface-2"
                }`}
              >
                {form.gender === g.key && <Check size={16} />}
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="password" className="label">{t("Mot de passe")}</label>
          <PasswordField
            id="password"
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={onChange}
            show={showPassword}
            onToggle={() => setShowPassword((s) => !s)}
          />
          <p className={`mt-1.5 text-[13px] ${issues.password ? "text-danger" : "text-subtle"}`}>
            {issues.password || t("6 caractères minimum.")}
          </p>
        </div>
        <button type="submit" disabled={!canSubmit} className="btn btn-primary btn-lg mt-2 w-full">
          {loading ? <Spinner /> : t("Créer mon compte")}
        </button>
        <p className="text-center text-[12px] leading-relaxed text-subtle">
          {t("En t'inscrivant, tu t'engages à respecter les autres membres et à partager dans la bienveillance.")}
        </p>
      </form>
    </AuthLayout>
  );
}
