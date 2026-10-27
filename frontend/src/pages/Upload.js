import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, ImagePlus, Layers, Plus, Star, X } from "lucide-react";
import { toast } from "react-toastify";
import Avatar from "../components/ui/Avatar";
import { useAuth } from "../context/AuthContext";
import { postsApi } from "../lib/api";
import { MEDIA_LIMITS, SOURCE_IMAGE_LIMIT, uploadMedia } from "../lib/cloudinaryUpload";
import { EMOTIONS } from "../lib/constants";
import { t } from "../i18n";

const MAX_FILES = 10;

export default function Upload() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState("select"); // select | details
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState("");
  const [emotions, setEmotions] = useState([]);
  const [progress, setProgress] = useState(null);
  const [failed, setFailed] = useState(false);
  // Médias déjà envoyés (par fichier) : « Réessayer » reprend là où l'envoi s'est arrêté.
  const uploadedRef = useRef(new Map());
  const resumeRef = useRef(new Map()); // état de reprise des envois inachevés

  // Pendant l'envoi : l'écran reste allumé (sinon Android coupe la connexion) et on prévient avant de quitter.
  const sending = progress !== null && progress < 100;
  useEffect(() => {
    if (!sending) return;
    let lock = null;
    const acquire = () => navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    const onVisible = () => document.visibilityState === "visible" && acquire();
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("beforeunload", warn);
    return () => {
      lock?.release().catch(() => {});
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("beforeunload", warn);
    };
  }, [sending]);

  // Libère les aperçus à la sortie.
  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    const accepted = [];
    for (const file of incoming) {
      if (!/^(image|video)\//.test(file.type)) {
        toast.error(t("{name} n'est ni une photo ni une vidéo", { name: file.name }));
      } else if (file.size > (file.type.startsWith("video") ? MEDIA_LIMITS.video : SOURCE_IMAGE_LIMIT)) {
        const max = file.type.startsWith("video") ? t("100 Mo pour une vidéo") : t("40 Mo pour une photo");
        toast.error(t("{name} est trop lourd ({max} maximum)", { name: file.name, max }));
      } else {
        accepted.push({ file, url: URL.createObjectURL(file), type: file.type.startsWith("video") ? "video" : "image", id: `${file.name}-${file.size}-${Math.random()}` });
      }
    }
    setFiles((prev) => {
      const next = [...prev, ...accepted].slice(0, MAX_FILES);
      if (prev.length + accepted.length > MAX_FILES) toast(t("{n} médias maximum par publication", { n: MAX_FILES }));
      return next;
    });
  };

  const removeFile = (id) => {
    const target = files.find((f) => f.id === id);
    if (target) URL.revokeObjectURL(target.url);
    uploadedRef.current.delete(id);
    resumeRef.current.delete(id);
    const next = files.filter((f) => f.id !== id);
    setFiles(next);
    setIndex((i) => Math.min(i, Math.max(0, next.length - 1)));
    if (!next.length) setStep("select");
  };

  // Ordre du carrousel : le premier média est la couverture (grille, aperçus de partage).
  const move = (from, to) => {
    if (to < 0 || to >= files.length) return;
    setFiles((list) => {
      const next = [...list];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
    setIndex(to);
  };

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, "").replace(/\s+/g, "");
    if (t && !tags.includes(t) && tags.length < 10) setTags((prev) => [...prev, t]);
    setTagInput("");
  };

  const toggleEmotion = (key) =>
    setEmotions((prev) => (prev.includes(key) ? prev.filter((e) => e !== key) : prev.length < 3 ? [...prev, key] : prev));

  const publish = async () => {
    if (!files.length || progress !== null) return;
    // Progression pondérée par la taille d'origine (une photo compressée pèse moins à l'arrivée).
    const total = files.reduce((sum, f) => sum + f.file.size, 0);
    const done = files.map((f) => (uploadedRef.current.has(f.id) ? 1 : 0));
    const update = () => setProgress(Math.min(99, Math.round((files.reduce((sum, f, i) => sum + done[i] * f.file.size, 0) / total) * 100)));
    setFailed(false);
    update();
    try {
      // Chaque média part directement vers Cloudinary, puis on crée les publications.
      const media = [];
      for (const [i, f] of files.entries()) {
        let item = uploadedRef.current.get(f.id);
        if (!item) {
          if (!resumeRef.current.has(f.id)) resumeRef.current.set(f.id, {});
          item = await uploadMedia(
            f.file,
            (loaded, size) => {
              done[i] = size ? loaded / size : 0;
              update();
            },
            resumeRef.current.get(f.id)
          );
          uploadedRef.current.set(f.id, item);
        }
        done[i] = 1;
        media.push(item);
      }
      await postsApi.create({ media, caption: caption.trim(), tags, emotions });
      uploadedRef.current.clear();
      setProgress(100);
      toast(t("Publication partagée 🎉"));
      navigate("/videos", { replace: true });
    } catch (err) {
      const kept = uploadedRef.current.size || [...resumeRef.current.values()].some((r) => r.next);
      toast.error(kept ? `${err.message} ${t("Les médias déjà envoyés sont gardés.")}` : err.message);
      setFailed(true);
      setProgress(null);
    }
  };

  const current = files[index];
  const close = () => (window.history.length > 1 ? navigate(-1) : navigate("/landing"));

  return (
    <div className="min-h-screen-d bg-bg sm:bg-surface-2/50 sm:py-8">
      <input ref={galleryRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />

      <div className="mx-auto flex min-h-screen-d max-w-[900px] flex-col overflow-hidden bg-bg sm:min-h-0 sm:rounded-3xl sm:border sm:border-line sm:shadow-card">
        <header className="flex h-14 items-center justify-between border-b border-line px-2 pt-safe">
          <button className="icon-btn" onClick={step === "details" ? () => setStep("select") : close} aria-label={t("Retour")}>
            {step === "details" ? <ArrowLeft size={22} /> : <X size={22} />}
          </button>
          <span className="font-display text-[17px] font-bold">{step === "select" ? t("Nouvelle publication") : t("Détails")}</span>
          {step === "select" ? (
            <button className="btn btn-ghost btn-sm font-bold text-accent" disabled={!files.length} onClick={() => setStep("details")}>{t("Suivant")}</button>
          ) : (
            <button className="btn btn-ghost btn-sm font-bold text-accent" disabled={progress !== null} onClick={publish}>{t("Partager")}</button>
          )}
        </header>

        {progress !== null && (
          <div className="h-1 w-full bg-surface-2">
            <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}

        {!files.length ? (
          <div
            className="flex flex-1 flex-col items-center justify-center gap-5 px-8 py-20 text-center sm:min-h-[520px]"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
          >
            <ImagePlus size={72} strokeWidth={1} className="text-ink" />
            <div>
              <p className="font-display text-xl font-bold">{t("Partage tes photos et vidéos")}</p>
              <p className="mt-1 text-muted">{t("Glisse-les ici ou choisis-les dans ta galerie (10 max · vidéo 100 Mo).")}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button className="btn btn-accent btn-md" onClick={() => galleryRef.current?.click()}>{t("Choisir dans la galerie")}</button>
              <button className="btn btn-secondary btn-md sm:hidden" onClick={() => cameraRef.current?.click()}>
                <Camera size={18} /> {t("Appareil photo")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col md:flex-row">
            {/* Aperçu */}
            <div className="relative flex aspect-square w-full items-center justify-center bg-black md:aspect-auto md:min-h-[520px] md:flex-1">
              <AnimatePresence mode="wait">
                <motion.div key={current?.id} className="flex h-full w-full items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {current?.type === "video" ? (
                    <video src={current.url} className="max-h-full max-w-full" controls playsInline />
                  ) : (
                    <img src={current?.url} alt="" className="max-h-full max-w-full object-contain" />
                  )}
                </motion.div>
              </AnimatePresence>
              {index > 0 && (
                <button className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow" onClick={() => setIndex(index - 1)} aria-label={t("Précédent")}><ChevronLeft size={18} /></button>
              )}
              {index < files.length - 1 && (
                <button className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow" onClick={() => setIndex(index + 1)} aria-label={t("Suivant")}><ChevronRight size={18} /></button>
              )}
              {files.length > 1 && (
                <div className="absolute bottom-3 flex gap-1">
                  {files.map((f, i) => <span key={f.id} className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-accent" : "bg-white/50"}`} />)}
                </div>
              )}
            </div>

            {/* Panneau latéral */}
            <div className="flex w-full flex-col md:w-[340px] md:border-l md:border-line">
              {step === "select" ? (
                <>
                {files.length > 1 && (
                  <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
                    <Layers size={17} className="shrink-0 text-accent" />
                    <span className="min-w-0 flex-1 text-[13px] text-muted">{t("{n} médias · 1 carrousel", { n: files.length })}</span>
                    <button className="icon-btn h-8 w-8" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={t("Déplacer vers la gauche")}><ChevronLeft size={18} /></button>
                    <button className="icon-btn h-8 w-8" disabled={index === files.length - 1} onClick={() => move(index, index + 1)} aria-label={t("Déplacer vers la droite")}><ChevronRight size={18} /></button>
                    <button className="btn btn-secondary btn-sm !px-2.5" disabled={index === 0} onClick={() => move(index, 0)}>
                      <Star size={14} /> {t("Couverture")}
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-4 gap-1.5 p-3 md:grid-cols-3">
                  {files.map((f, i) => (
                    <div key={f.id} className={`relative aspect-square overflow-hidden rounded-lg ${i === index ? "ring-2 ring-accent" : ""}`}>
                      <button className="h-full w-full" onClick={() => setIndex(i)}>
                        {f.type === "video" ? <video src={f.url} className="h-full w-full object-cover" muted /> : <img src={f.url} alt="" className="h-full w-full object-cover" />}
                      </button>
                      <button onClick={() => removeFile(f.id)} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white" aria-label={t("Retirer")}>
                        <X size={12} />
                      </button>
                      {files.length > 1 && (
                        <span className={`pointer-events-none absolute bottom-1 left-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${i === 0 ? "bg-accent text-white" : "bg-black/70 text-white"}`}>
                          {i === 0 ? <Star size={10} fill="currentColor" /> : i + 1}
                        </span>
                      )}
                    </div>
                  ))}
                  {files.length < MAX_FILES && (
                    <button onClick={() => galleryRef.current?.click()} className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed border-line text-muted hover:border-accent hover:text-accent" aria-label={t("Ajouter")}>
                      <Plus size={22} />
                    </button>
                  )}
                </div>
                </>
              ) : (
                <div className="flex flex-col gap-5 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar user={user} size="sm" />
                    <span className="font-semibold">{user?.username}</span>
                  </div>
                  <div>
                    <textarea
                      value={caption}
                      onChange={(e) => setCaption(e.target.value.slice(0, 2200))}
                      placeholder={t("Écris une légende…")}
                      rows={5}
                      className="w-full resize-none bg-transparent text-[15px] placeholder:text-subtle focus:outline-none"
                      autoFocus
                    />
                    <p className="text-right text-xs text-subtle">{caption.length}/2 200</p>
                  </div>

                  <div>
                    <h3 className="label">{t("Hashtags")}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <button key={tag} onClick={() => setTags(tags.filter((x) => x !== tag))} className="chip chip-active !py-1 text-[13px]">
                          #{tag} <X size={12} />
                        </button>
                      ))}
                    </div>
                    <input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (["Enter", " ", ","].includes(e.key)) {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      onBlur={addTag}
                      placeholder={t("#vacances, #amis…")}
                      className="input mt-2 !py-2.5"
                    />
                  </div>

                  <div>
                    <h3 className="label">{t("Ambiance (3 max)")}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {EMOTIONS.map((e) => (
                        <button
                          key={e.key}
                          onClick={() => toggleEmotion(e.key)}
                          className="chip !px-3 !py-1 text-[13px]"
                          style={emotions.includes(e.key) ? { backgroundColor: e.color, borderColor: e.color, color: "#fff" } : undefined}
                        >
                          {e.emoji} {e.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button className="btn btn-accent btn-lg w-full" onClick={publish} disabled={progress !== null}>
                    {progress !== null ? t("Publication… {n} %", { n: progress }) : failed ? t("Réessayer") : t("Partager")}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
