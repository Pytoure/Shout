import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, ChevronRight, Download, LifeBuoy, Send, ShieldCheck } from "lucide-react";
import { IosInstallSheet } from "../components/push/PushPrompt";
import { canInstall, onInstallAvailable, promptInstall } from "../lib/install";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import { useAuth } from "../context/AuthContext";
import { LANGUAGES, lang, setLanguage, t } from "../i18n";
import { usersApi } from "../lib/api";
import { enablePush, pushStatus, sendTestPush } from "../lib/push";

const DEFAULT_PREFS = {
  reactions: true, comments: true, follows: true, messages: true,
  checkin: false, checkinTime: "20:00", quietStart: "22:00", quietEnd: "08:00",
};

function Section({ id, title, description, children }) {
  return (
    <section id={id} className="scroll-mt-16 border-b border-line px-4 py-5">
      <h2 className="font-display text-[17px] font-bold">{title}</h2>
      {description && <p className="mt-0.5 text-[14px] text-muted">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
      <span className="relative shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-7 w-12 rounded-full bg-surface-3 transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="grid gap-1 rounded-xl bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-10 rounded-lg px-2 py-2 text-[13px] font-semibold transition ${value === o.key ? "bg-surface text-ink shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Settings() {
  const { user, updateUser } = useAuth();
  const settings = user?.settings || {};
  const [prefs, setPrefs] = useState({ ...DEFAULT_PREFS, ...(settings.notificationPrefs || {}) });
  const [dmPolicy, setDmPolicy] = useState(settings.dmPolicy || "everyone");
  const [privacy, setPrivacy] = useState({ readReceipts: true, showPresence: true, ...(settings.privacy || {}) });
  const [blocked, setBlocked] = useState(null);
  const [push, setPush] = useState(() => pushStatus());
  const [iosHelp, setIosHelp] = useState(false);
  const [installable, setInstallable] = useState(canInstall);

  useEffect(() => onInstallAvailable(setInstallable), []);

  const activatePush = async () => {
    if (push === "ios_install") return setIosHelp(true);
    const token = await enablePush();
    setPush(pushStatus());
    toast(token ? t("Notifications activées 🔔") : t("Impossible d'activer les notifications sur cet appareil"));
  };

  const testPush = async () => {
    try {
      await sendTestPush();
      toast(t("Notification de test envoyée. Mets l'app en arrière-plan pour la voir."));
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    usersApi.blocked().then(setBlocked).catch(() => setBlocked([]));
    if (window.location.hash) setTimeout(() => document.querySelector(window.location.hash)?.scrollIntoView(), 200);
  }, []);

  const save = async (patch) => {
    try {
      const res = await usersApi.updateSettings(patch);
      updateUser({ settings: res.settings });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const setPrivacyPref = (key, value) => {
    setPrivacy((p) => ({ ...p, [key]: value }));
    save({ privacy: { [key]: value } });
  };

  const setPref = (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    save({ notificationPrefs: { [key]: value } });
  };

  const changeLanguage = async (next) => {
    if (next === lang) return;
    await save({ language: next });
    setLanguage(next);
  };

  const unblock = async (u) => {
    setBlocked((list) => list.filter((b) => b._id !== u._id));
    try {
      await usersApi.toggleBlock(u._id);
      toast(t("{name} est débloqué·e", { name: u.username }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <AppShell>
      <PageHeader title={t("Paramètres")} />

      <Section title={t("Langue")}>
        <Segmented value={lang} options={LANGUAGES} onChange={changeLanguage} />
      </Section>

      <Section id="notifications" title={t("Notifications")} description={t("Shout te prévient uniquement pour ce qui compte : des personnes qui te répondent.")}>
        <Toggle label={t("Échos sur mes shouts")} checked={prefs.comments} onChange={(v) => setPref("comments", v)} />
        <Toggle label={t("Réactions")} description={t("Regroupées pour ne pas te submerger")} checked={prefs.reactions} onChange={(v) => setPref("reactions", v)} />
        <Toggle label={t("Nouveaux abonnés")} checked={prefs.follows} onChange={(v) => setPref("follows", v)} />
        <Toggle label={t("Messages privés")} checked={prefs.messages} onChange={(v) => setPref("messages", v)} />

        <div className="mt-3 rounded-2xl border border-line p-4">
          <Toggle
            label={t("Vibe du jour")}
            description={t("Un petit rappel pour donner ta vibe, à l'heure de ton choix")}
            checked={prefs.checkin}
            onChange={(v) => setPref("checkin", v)}
          />
          {prefs.checkin && (
            <label className="mt-2 flex items-center justify-between text-[15px]">
              {t("Heure du rappel")}
              <input type="time" className="input !w-32 !py-2" value={prefs.checkinTime} onChange={(e) => setPref("checkinTime", e.target.value)} />
            </label>
          )}
        </div>

        <div className="mt-3 rounded-2xl border border-line p-4">
          <p className="text-[15px] font-medium">{t("Heures calmes")}</p>
          <p className="text-[13px] text-muted">{t("Aucune notification push pendant cette plage.")}</p>
          <div className="mt-3 flex items-center gap-3 text-[14px]">
            <input type="time" aria-label={t("Début")} className="input !py-2" value={prefs.quietStart} onChange={(e) => setPref("quietStart", e.target.value)} />
            <span className="text-muted">→</span>
            <input type="time" aria-label={t("Fin")} className="input !py-2" value={prefs.quietEnd} onChange={(e) => setPref("quietEnd", e.target.value)} />
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-line p-4">
          <p className="text-[15px] font-medium">{t("Notifications sur cet appareil")}</p>
          <p className="text-[13px] text-muted">
            {{
              granted: t("Activées : tu les reçois même quand Shout est fermé."),
              ok: t("Désactivées sur cet appareil."),
              denied: t("Bloquées par ton navigateur. Autorise-les dans ses réglages, puis reviens ici."),
              ios_install: t("Sur iPhone, ajoute Shout à ton écran d'accueil pour recevoir les notifications."),
              unsupported: t("Ce navigateur ne prend pas en charge les notifications push."),
              not_configured: t("Les notifications push ne sont pas encore disponibles."),
            }[push]}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(push === "ok" || push === "ios_install") && (
              <button className="btn btn-primary btn-sm" onClick={activatePush}><BellRing size={15} /> {t("Activer")}</button>
            )}
            {push === "granted" && (
              <button className="btn btn-outline btn-sm" onClick={testPush}><Send size={15} /> {t("Envoyer une notification de test")}</button>
            )}
          </div>
        </div>
        <IosInstallSheet open={iosHelp} onClose={() => setIosHelp(false)} />
      </Section>

      <Section title={t("Messages privés")} description={t("Qui peut t'écrire en privé ?")}>
        <Segmented
          value={dmPolicy}
          options={[
            { key: "everyone", label: t("Tout le monde") },
            { key: "following", label: t("Personnes que je suis") },
            { key: "none", label: t("Personne") },
          ]}
          onChange={(v) => {
            setDmPolicy(v);
            save({ dmPolicy: v });
          }}
        />
        <p className="mt-2 text-[13px] text-subtle">
          {user?.isMinor
            ? t("Pour ta sécurité, seules les personnes que tu suis et qui te suivent peuvent t'écrire.")
            : t("Les personnes que tu ne suis pas arrivent dans tes demandes de message.")}
        </p>
      </Section>

      <Section title={t("Confidentialité des messages")} description={t("Comme sur WhatsApp, ces réglages sont réciproques.")}>
        <Toggle
          label={t("Confirmations de lecture")}
          description={t("Les ✓✓ bleus. Si tu les désactives, tu ne verras pas non plus quand les autres lisent tes messages.")}
          checked={privacy.readReceipts}
          onChange={(v) => setPrivacyPref("readReceipts", v)}
        />
        <Toggle
          label={t("Statut en ligne")}
          description={t("« En ligne » et « vu·e à … ». Si tu le masques, tu ne verras pas non plus celui des autres.")}
          checked={privacy.showPresence}
          onChange={(v) => setPrivacyPref("showPresence", v)}
        />
      </Section>

      <Section title={t("Comptes bloqués")}>
        {blocked === null ? null : blocked.length === 0 ? (
          <p className="text-[14px] text-muted">{t("Tu n'as bloqué personne.")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {blocked.map((u) => (
              <li key={u._id} className="flex items-center gap-3 py-2.5">
                <Avatar user={u} size="sm" />
                <span className="flex-1 truncate font-medium">{u.username}</span>
                <button className="btn btn-outline btn-sm" onClick={() => unblock(u)}>{t("Débloquer")}</button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {installable && (
        <button
          onClick={async () => setInstallable(!(await promptInstall()) && canInstall())}
          className="flex w-full items-center gap-3 border-b border-line px-4 py-4 text-left transition hover:bg-surface-2"
        >
          <Download size={20} className="text-accent" />
          <span className="flex-1 font-medium">{t("Installer l'application Shout")}</span>
          <ChevronRight size={18} className="text-subtle" />
        </button>
      )}

      <Link to="/aide" className="flex items-center gap-3 px-4 py-4 transition hover:bg-surface-2">
        <LifeBuoy size={20} className="text-danger" />
        <span className="flex-1 font-medium">{t("Besoin d'aide maintenant ?")}</span>
        <ChevronRight size={18} className="text-subtle" />
      </Link>

      {(user?.role === "admin" || user?.role === "moderator") && (
        <Link to="/admin" className="flex items-center gap-3 border-t border-line px-4 py-4 transition hover:bg-surface-2">
          <ShieldCheck size={20} className="text-accent" />
          <span className="flex-1 font-medium">{t("Console d'administration")}</span>
          <ChevronRight size={18} className="text-subtle" />
        </Link>
      )}
    </AppShell>
  );
}
