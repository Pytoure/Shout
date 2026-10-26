import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authApi } from "../lib/api";
import GoogleSignIn, { OrDivider } from "./GoogleSignIn";
import AuthLayout, { FormError, PasswordField } from "./AuthLayout";
import Spinner from "./ui/Spinner";
import { t } from "../i18n";

export default function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [form, setForm] = useState({ emailOrPhone: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const canSubmit = form.emailOrPhone.trim() && form.password && !loading;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      const session = await authApi.login({ ...form, emailOrPhone: form.emailOrPhone.trim() });
      login(session);
      navigate(location.state?.from || "/landing", { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t("Content de te revoir")}
      subtitle={t("Connecte-toi pour retrouver ton fil et tes proches.")}
      footer={<>{t("Pas encore de compte ?")} <Link to="/register" className="font-semibold text-accent hover:underline">{t("Inscris-toi")}</Link></>}
    >
      <FormError>{error}</FormError>
      <GoogleSignIn onError={setError} />
      <OrDivider />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="emailOrPhone" className="label">{t("Email ou téléphone")}</label>
          <input
            id="emailOrPhone"
            name="emailOrPhone"
            className="input"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            value={form.emailOrPhone}
            onChange={onChange}
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="password" className="label">{t("Mot de passe")}</label>
          <PasswordField
            id="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={onChange}
            show={showPassword}
            onToggle={() => setShowPassword((s) => !s)}
          />
        </div>
        <button type="submit" disabled={!canSubmit} className="btn btn-primary btn-lg mt-2 w-full">
          {loading ? <Spinner /> : t("Se connecter")}
        </button>
      </form>
    </AuthLayout>
  );
}
