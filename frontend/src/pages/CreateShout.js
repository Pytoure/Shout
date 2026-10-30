import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { AlignCenter, AlignLeft, AlignRight, Bold, EyeOff, Italic, Mic, RotateCcw, Square, Strikethrough, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import AudioPlayer from "../components/shout/AudioPlayer";
import Avatar from "../components/ui/Avatar";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import useRecorder from "../hooks/useRecorder";
import { shoutsApi } from "../lib/api";
import { enqueue } from "../lib/outbox";
import { CATEGORIES, EMOTIONS, SHOUT_MAX_CHARS, getEmotion } from "../lib/constants";
import { formatDuration } from "../lib/format";
import { t } from "../i18n";

const DRAFT_KEY = "shout:draft";
const MAX_RECORD = 60;

const readDraft = () => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY)) || {};
  } catch {
    return {};
  }
};

function CharRing({ count }) {
  const ratio = Math.min(count / SHOUT_MAX_CHARS, 1);
  const remaining = SHOUT_MAX_CHARS - count;
  const r = 9;
  const c = 2 * Math.PI * r;
  const color = remaining < 0 ? "rgb(var(--danger))" : remaining < 100 ? "#f59e0b" : "rgb(var(--accent))";
  if (!count) return null;
  return (
    <span className="flex items-center gap-1.5">
      {remaining < 100 && <span className={`text-xs tabular-nums ${remaining < 0 ? "text-danger" : "text-muted"}`}>{remaining}</span>}
      <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90">
        <circle cx="12" cy="12" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="2.5" />
        <circle cx="12" cy="12" r={r} fill="none" stroke={color} strokeWidth="2.5" strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} strokeLinecap="round" />
      </svg>
    </span>
  );
}

function ToolButton({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${active ? "bg-accent/15 text-accent" : "text-muted hover:bg-surface-2"}`}
    >
      {children}
    </button>
  );
}

export default function CreateShout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const draft = useMemo(readDraft, []);
  const [emotion, setEmotion] = useState(location.state?.emotion || draft.emotion || "");
  const [category, setCategory] = useState(draft.category || "confession");
  const [anonymous, setAnonymous] = useState(Boolean(draft.anonymous));
  const [publishing, setPublishing] = useState(false);
  const recorder = useRecorder({ maxSeconds: MAX_RECORD });
  const wantsVoice = Boolean(location.state?.voice);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false, code: false, codeBlock: false, horizontalRule: false, link: false }),
      TextAlign.configure({ types: ["paragraph"] }),
      Placeholder.configure({ placeholder: wantsVoice ? t("Ajoute un mot à ton vocal (facultatif)…") : t("Balance ce que t'as en tête…") }),
      CharacterCount,
    ],
    content: draft.content || "",
    autofocus: wantsVoice ? false : "end",
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: "rich-text text-[19px] leading-relaxed min-h-[140px]" } },
  });

  const charCount = editor?.storage.characterCount?.characters() ?? 0;
  const hasText = charCount > 0;
  const hasAudio = Boolean(recorder.file);
  const tooLong = charCount > SHOUT_MAX_CHARS;
  const canPublish = (hasText || hasAudio) && emotion && !tooLong && !publishing && recorder.status !== "recording";
  const current = emotion ? getEmotion(emotion) : null;

  // Brouillon automatique (comme sur X).
  useEffect(() => {
    if (!editor) return;
    const save = () =>
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ content: editor.isEmpty ? "" : editor.getHTML(), emotion, category, anonymous }));
    save();
    editor.on("update", save);
    return () => editor.off("update", save);
  }, [editor, emotion, category, anonymous]);

  const close = () => (window.history.length > 1 ? navigate(-1) : navigate("/landing"));

  const publish = async () => {
    if (!canPublish) return;
    setPublishing(true);
    // Hors ligne et sans vocal : le shout est gardé et publié au retour du réseau.
    if (navigator.onLine === false && !recorder.file) {
      enqueue({ method: "post", url: "/shouts", data: { content: editor.getHTML(), emotion, category, anonymous } });
      localStorage.removeItem(DRAFT_KEY);
      toast(t("Hors ligne : ton shout sera publié dès le retour du réseau"));
      return navigate("/landing", { replace: true });
    }
    try {
      const form = new FormData();
      form.append("content", hasText ? editor.getHTML() : "");
      form.append("emotion", emotion);
      form.append("category", category);
      form.append("anonymous", String(anonymous));
      if (recorder.file) form.append("audio", recorder.file);
      const created = await shoutsApi.create(form);
      localStorage.removeItem(DRAFT_KEY);
      // Un seul message de confirmation, affiché par l'accueil (avec la « même vibe » s'il y a lieu).
      navigate("/landing", {
        replace: true,
        state: { created: { emotion: created.emotion, resonanceCount: created.resonanceCount, support: created.support } },
      });
    } catch (err) {
      toast.error(err.message);
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen-d bg-bg sm:bg-surface-2/50 sm:py-10">
      <div
        className="relative mx-auto flex min-h-screen-d max-w-[640px] flex-col overflow-hidden bg-bg sm:min-h-0 sm:rounded-3xl sm:border sm:border-line sm:shadow-card"
      >
        {current && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-60 transition-colors duration-700"
            style={{ background: `linear-gradient(180deg, ${current.color}26 0%, transparent 100%)` }}
          />
        )}

        <header className="relative z-10 flex h-14 items-center justify-between px-2 pt-safe sm:px-3">
          <button className="icon-btn" onClick={close} aria-label={t("Fermer")}>
            <X size={22} />
          </button>
          <span className="font-display text-[17px] font-bold">{t("Nouveau shout")}</span>
          <button className="btn btn-primary btn-sm mr-1 min-w-[84px]" disabled={!canPublish} onClick={publish}>
            {publishing ? <Spinner size={16} /> : t("Publier")}
          </button>
        </header>

        <div className="relative z-10 flex flex-1 flex-col px-4 pb-6">
          <div className="flex gap-3 pt-2">
            {anonymous ? (
              <span className="flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full bg-surface-3 text-lg" aria-hidden="true">🎭</span>
            ) : (
              <Avatar user={user} />
            )}
            <div className="min-w-0 flex-1">
              {current && (
                <span className="mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: `${current.color}1f`, color: current.color }}>
                  {current.emoji} {t("en mode {emotion}", { emotion: current.label.toLowerCase() })}
                </span>
              )}
              <EditorContent editor={editor} />
            </div>
          </div>

          {/* Vocal */}
          <div className="mt-4">
            {recorder.status === "recording" && (
              <div className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-3">
                <span className="relative flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-danger" />
                </span>
                <span className="flex-1 text-[15px] font-semibold tabular-nums">
                  {formatDuration(recorder.seconds)} <span className="font-normal text-muted">/ {formatDuration(MAX_RECORD)}</span>
                </span>
                <button className="btn btn-danger btn-sm" onClick={recorder.stop}>
                  <Square size={14} fill="currentColor" /> {t("Arrêter")}
                </button>
              </div>
            )}
            {recorder.status === "done" && recorder.url && (
              <div className="flex items-center gap-2">
                <AudioPlayer src={recorder.url} accent={current?.color} className="flex-1" />
                <button className="icon-btn text-muted" onClick={() => { recorder.reset(); recorder.start(); }} aria-label={t("Réenregistrer")}>
                  <RotateCcw size={19} />
                </button>
                <button className="icon-btn text-danger" onClick={recorder.reset} aria-label={t("Supprimer le vocal")}>
                  <Trash2 size={19} />
                </button>
              </div>
            )}
            {recorder.status === "idle" && wantsVoice && (
              <button onClick={recorder.start} className="flex w-full items-center justify-center gap-3 rounded-2xl border border-dashed border-line py-6 text-[15px] font-semibold text-muted transition hover:border-accent hover:text-accent">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger text-white shadow-lg shadow-danger/30"><Mic size={22} /></span>
                {t("Appuie pour enregistrer (60 s max)")}
              </button>
            )}
            {recorder.error && <p className="mt-2 text-sm text-danger">{recorder.error}</p>}
          </div>

          {/* Barre d'outils */}
          <div className="mt-4 flex items-center justify-between border-y border-line py-1.5">
            <div className="flex items-center">
              <ToolButton label={t("Gras")} active={editor?.isActive("bold")} onClick={() => editor?.chain().focus().toggleBold().run()}><Bold size={18} /></ToolButton>
              <ToolButton label={t("Italique")} active={editor?.isActive("italic")} onClick={() => editor?.chain().focus().toggleItalic().run()}><Italic size={18} /></ToolButton>
              <ToolButton label={t("Barré")} active={editor?.isActive("strike")} onClick={() => editor?.chain().focus().toggleStrike().run()}><Strikethrough size={18} /></ToolButton>
              <span className="mx-1 h-5 w-px bg-line" />
              <ToolButton label={t("Aligner à gauche")} active={editor?.isActive({ textAlign: "left" })} onClick={() => editor?.chain().focus().setTextAlign("left").run()}><AlignLeft size={18} /></ToolButton>
              <ToolButton label={t("Centrer")} active={editor?.isActive({ textAlign: "center" })} onClick={() => editor?.chain().focus().setTextAlign("center").run()}><AlignCenter size={18} /></ToolButton>
              <ToolButton label={t("Aligner à droite")} active={editor?.isActive({ textAlign: "right" })} onClick={() => editor?.chain().focus().setTextAlign("right").run()}><AlignRight size={18} /></ToolButton>
              {recorder.status === "idle" && !wantsVoice && (
                <>
                  <span className="mx-1 h-5 w-px bg-line" />
                  <ToolButton label={t("Enregistrer un vocal")} onClick={recorder.start}><Mic size={18} /></ToolButton>
                </>
              )}
            </div>
            <CharRing count={charCount} />
          </div>

          {/* Émotion */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-[13px] font-semibold uppercase tracking-wide text-muted">
              {t("Ta vibe")} {!emotion && <span className="normal-case tracking-normal text-danger">· {t("requis")}</span>}
            </h2>
            <div className="flex flex-wrap gap-2">
              {EMOTIONS.map((e) => {
                const active = emotion === e.key;
                return (
                  <button
                    key={e.key}
                    onClick={() => setEmotion(e.key)}
                    className="chip"
                    style={active ? { backgroundColor: e.color, borderColor: e.color, color: "#fff" } : undefined}
                    aria-pressed={active}
                  >
                    <span aria-hidden="true">{e.emoji}</span> {e.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Catégorie */}
          <section className="mt-5">
            <h2 className="mb-2.5 text-[13px] font-semibold uppercase tracking-wide text-muted">{t("Catégorie")}</h2>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {CATEGORIES.map((c) => (
                <button key={c.key} onClick={() => setCategory(c.key)} className={`chip ${category === c.key ? "chip-active" : ""}`} aria-pressed={category === c.key}>
                  <span aria-hidden="true">{c.emoji}</span> {c.label}
                </button>
              ))}
            </div>
          </section>

          {/* Anonymat */}
          <button
            type="button"
            role="switch"
            aria-checked={anonymous}
            onClick={() => setAnonymous((a) => !a)}
            className={`mt-5 flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${anonymous ? "border-ink bg-ink/5" : "border-line hover:bg-surface-2/60"}`}
          >
            <EyeOff size={20} className={anonymous ? "text-ink" : "text-muted"} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{t("Publier en anonyme")}</span>
              <span className="block text-[13px] text-muted">
                {anonymous ? t("Ni ton nom ni ta photo ne seront visibles. Le shout n'apparaît pas sur ton profil public.") : t("Ton nom et ta photo seront visibles.")}
              </span>
            </span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${anonymous ? "bg-accent" : "bg-surface-3"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${anonymous ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
