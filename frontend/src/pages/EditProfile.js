import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Images, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { usersApi } from "../lib/api";
import { GENDERS } from "../lib/constants";
import { t } from "../i18n";

const AVATAR_SEEDS = ["Amelia", "Sophia", "Ethan", "Noah", "Ava", "Mia", "Lucas", "Oliver", "Emma", "Liam", "Leo", "Sara", "Riley", "Vivian", "Nolan", "Jude", "Emery", "Avery", "Destiny", "Amaya", "Wyatt"];
const avatarUrl = (seed) => `https://api.dicebear.com/9.x/adventurer/svg?seed=${seed}&backgroundColor=ffd5dc,ffdfbf,c0aede,d1d4f9,b6e3f4`;

export default function EditProfile() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ username: user?.username || "", bio: user?.bio || "", gender: user?.gender || "autre" });
  const [avatar, setAvatar] = useState({ preview: user?.avatar || "", file: null, url: undefined });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => avatar.file && URL.revokeObjectURL(avatar.preview), [avatar]);

  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error(t("Choisis une image"));
    if (file.size > 5 * 1024 * 1024) return toast.error(t("L'image ne doit pas dépasser 5 Mo"));
    setAvatar({ preview: URL.createObjectURL(file), file, url: undefined });
  };

  const dirty =
    form.username.trim() !== (user?.username || "") ||
    form.bio !== (user?.bio || "") ||
    form.gender !== (user?.gender || "autre") ||
    avatar.file ||
    avatar.url !== undefined;
  const valid = form.username.trim().length >= 2;

  const save = async () => {
    if (!dirty || !valid || saving) return;
    setSaving(true);
    try {
      const data = new FormData();
      data.append("username", form.username.trim());
      data.append("bio", form.bio.trim());
      data.append("gender", form.gender);
      if (avatar.file) data.append("avatar", avatar.file);
      else if (avatar.url !== undefined) data.append("avatarUrl", avatar.url);
      const res = await usersApi.update(data);
      updateUser(res.user);
      toast(t("Profil mis à jour"));
      navigate("/profile");
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title={t("Éditer le profil")}
        right={
          <button className="btn btn-primary btn-sm min-w-[96px]" disabled={!dirty || !valid || saving} onClick={save}>
            {saving ? <Spinner size={16} /> : t("Enregistrer")}
          </button>
        }
      />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />

      <div className="flex flex-col items-center px-4 pt-8">
        <button onClick={() => setPickerOpen(true)} className="group relative rounded-full" aria-label={t("Changer la photo")}>
          <Avatar src={avatar.preview} name={form.username} size="2xl" />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
            <Camera size={28} />
          </span>
        </button>
        <button onClick={() => setPickerOpen(true)} className="mt-3 text-[15px] font-semibold text-accent">{t("Changer la photo")}</button>
      </div>

      <div className="space-y-5 px-4 py-8">
        <div>
          <label className="label" htmlFor="username">{t("Nom d'utilisateur")}</label>
          <input id="username" className="input" maxLength={30} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          {!valid && <p className="mt-1.5 text-[13px] text-danger">{t("Au moins 2 caractères")}</p>}
        </div>
        <div>
          <label className="label" htmlFor="bio">{t("Bio")}</label>
          <textarea
            id="bio"
            rows={4}
            maxLength={160}
            className="input resize-none"
            placeholder={t("Quelques mots sur toi…")}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
          <p className="mt-1 text-right text-[12px] text-subtle">{form.bio.length}/160</p>
        </div>
        <div>
          <span className="label">{t("Genre")}</span>
          <div className="grid grid-cols-3 gap-2">
            {GENDERS.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setForm({ ...form, gender: g.key })}
                className={`h-11 rounded-xl border text-[15px] font-medium transition ${form.gender === g.key ? "border-ink bg-ink text-bg" : "border-line hover:bg-surface-2"}`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-subtle">{t("Utilisé uniquement pour les préférences de « Me confier ».")}</p>
        </div>
      </div>

      <Sheet open={pickerOpen} onClose={() => { setPickerOpen(false); setGallery(false); }} title={gallery ? t("Choisir un avatar") : t("Photo de profil")}>
        {gallery ? (
          <div className="grid grid-cols-4 gap-3 px-5 pb-6 sm:grid-cols-5">
            {AVATAR_SEEDS.map((seed) => {
              const url = avatarUrl(seed);
              return (
                <button
                  key={seed}
                  onClick={() => {
                    setAvatar({ preview: url, file: null, url });
                    setPickerOpen(false);
                    setGallery(false);
                  }}
                  className={`aspect-square overflow-hidden rounded-full bg-surface-2 transition hover:scale-105 ${avatar.preview === url ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
                >
                  <img src={url} alt={`Avatar ${seed}`} className="h-full w-full" loading="lazy" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="pb-3">
            <SheetAction icon={Camera} label={t("Importer une photo")} onClick={() => { setPickerOpen(false); fileRef.current?.click(); }} />
            <SheetAction icon={Images} label={t("Choisir un avatar illustré")} onClick={() => setGallery(true)} />
            {avatar.preview && (
              <SheetAction icon={Trash2} label={t("Supprimer la photo")} danger onClick={() => { setAvatar({ preview: "", file: null, url: "" }); setPickerOpen(false); }} />
            )}
          </div>
        )}
      </Sheet>
    </AppShell>
  );
}
