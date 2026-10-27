import React, { memo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Ban, ChartNoAxesColumn, Ellipsis, EyeOff, ThumbsDown, Flag, Link2, MessageCircle, MessageCircleOff, Share, Sparkles, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { t } from "../../i18n";
import { copyLink, shareLink } from "../../lib/share";
import { feedApi, shoutsApi, usersApi } from "../../lib/api";
import useDwell from "../../hooks/useDwell";
import { getCategory, getEmotion } from "../../lib/constants";
import { compactNumber, fullDate, timeAgo } from "../../lib/format";
import ReportSheet from "../safety/ReportSheet";
import Avatar from "../ui/Avatar";
import Confirm from "../ui/Confirm";
import Sheet, { SheetAction } from "../ui/Sheet";
import AudioPlayer from "./AudioPlayer";
import ReactionButton, { ReactionSummary } from "./ReactionButton";
import RichText from "./RichText";

// Partage avec aperçu enrichi (voir lib/share.js) ; réexporté pour les écrans existants.
export { shareLink } from "../../lib/share";

export function EmotionChip({ emotion, className = "" }) {
  const e = getEmotion(emotion);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${className}`}
      style={{ backgroundColor: `${e.color}1f`, color: e.color }}
    >
      <span aria-hidden="true">{e.emoji}</span>
      {e.label}
    </span>
  );
}

// « Pourquoi je vois ça ? » — transparence de l'algorithme d'écho.
const REASONS = {
  resonance: { icon: "🫂", label: "Ressent la même chose que toi" },
  unanswered: { icon: "🌱", label: "N'a pas encore reçu d'écho" },
  following: { icon: "👤", label: "Tu suis cette personne" },
  popular: { icon: "✨", label: "Touche beaucoup de monde" },
  affinity: { icon: "💬", label: "Tu échanges souvent avec cette personne" },
  trending: { icon: "🔥", label: "Ça décolle en ce moment" },
  taste: { icon: "🎯", label: "Une émotion qui te parle" },
};

function ShoutCard({ shout, currentUserId, onReact, onDelete, onBlockAuthor, onNotInterested, detail = false }) {
  const navigate = useNavigate();
  const cardRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // "delete" | "block"
  const [reportOpen, setReportOpen] = useState(false);
  const [commentsDisabled, setCommentsDisabled] = useState(Boolean(shout.commentsDisabled));
  const author = shout.user || {};
  const authorId = author._id || author.id;
  const isMine = Boolean(shout.isMine || (currentUserId && authorId === currentUserId));
  // Anonyme : visage masqué et pas de lien vers le profil, pour tout le monde (l'auteur voit
  // exactement ce que voient les autres, avec une simple mention « toi »).
  const hiddenAuthor = Boolean(shout.anonymous);
  const emotion = getEmotion(shout.emotion);
  const category = getCategory(shout.category);
  const reason = !detail && REASONS[shout.reason];
  // Temps de lecture réel : nourrit le fil « Pour toi » et la portée affichée à l'auteur.
  useDwell(cardRef, shout._id, { enabled: Boolean(currentUserId) && !isMine, opened: detail });

  const notInterested = async () => {
    setMenuOpen(false);
    onNotInterested?.(shout);
    toast(t("Compris, tu verras moins de contenus comme celui-ci"));
    try {
      await feedApi.notInterested("shout", shout._id);
    } catch {
      /* simple préférence : pas d'erreur bloquante */
    }
  };

  const openDetail = (e) => {
    // Ignore les clics venant des portails (menus) et les sélections de texte.
    if (detail || !e.currentTarget.contains(e.target) || window.getSelection()?.toString()) return;
    if (e.target.closest("a,button,audio,[role=slider]")) return;
    navigate(`/shout/${shout._id}`);
  };

  const toggleComments = async () => {
    setMenuOpen(false);
    try {
      const res = await shoutsApi.toggleComments(shout._id);
      setCommentsDisabled(res.commentsDisabled);
      toast(res.commentsDisabled ? t("Échos désactivés") : t("Échos réactivés"));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const block = async () => {
    setConfirm(null);
    try {
      await usersApi.toggleBlock(authorId);
      toast(t("{name} est bloqué·e", { name: author.username }));
      onBlockAuthor?.(authorId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <article
      ref={cardRef}
      onClick={openDetail}
      className={`relative border-b border-line px-4 transition-colors ${detail ? "py-4" : "cursor-pointer py-3 hover:bg-surface-2/40"}`}
    >
      {reason && (
        <p className="mb-1 ml-[52px] flex items-center gap-1.5 text-[12px] font-medium text-subtle" title={t("Pourquoi je vois ça ?")}>
          <span aria-hidden="true">{reason.icon}</span>
          {t(reason.label)}
        </p>
      )}
      <div className="flex gap-3">
        {hiddenAuthor ? (
          <span className={`flex shrink-0 select-none items-center justify-center rounded-full bg-surface-3 ${detail ? "h-14 w-14 text-2xl" : "h-10 w-10 text-lg"}`} aria-hidden="true">🎭</span>
        ) : (
          <Link to={`/u/${authorId}`} className="shrink-0" aria-label={t("Profil de {name}", { name: author.username })}>
            <Avatar user={author} size={detail ? "lg" : "md"} />
          </Link>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className={`min-w-0 flex-1 ${detail ? "" : "flex flex-wrap items-center gap-x-1.5"}`}>
              {hiddenAuthor ? (
                <span className="truncate text-[15px] font-bold">{t("Anonyme")}</span>
              ) : (
                <Link to={`/u/${authorId}`} className="truncate text-[15px] font-bold hover:underline">
                  {author.username || t("Utilisateur")}
                </Link>
              )}
              {shout.anonymous && isMine && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted" title={t("Les autres ne voient pas que c'est toi")}>
                  <EyeOff size={11} /> {t("toi")}
                </span>
              )}
              {!detail && (
                <time className="text-[14px] text-muted" dateTime={shout.createdAt} title={fullDate(shout.createdAt)}>
                  · {timeAgo(shout.createdAt)}
                </time>
              )}
              <div className={`flex flex-wrap items-center gap-1.5 ${detail ? "mt-1" : "w-full"}`}>
                <EmotionChip emotion={shout.emotion} />
                {category && <span className="text-[12px] text-subtle">{category.emoji} {category.label}</span>}
              </div>
            </div>
            <button
              className="icon-btn -mr-2 -mt-1 h-8 w-8 text-muted"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(true);
              }}
              aria-label={t("Plus d'options")}
            >
              <Ellipsis size={18} />
            </button>
          </div>

          <RichText
            html={shout.content}
            clamp={detail ? 0 : 8}
            className={`mt-2 ${detail ? "text-[17px] [&_.rich-text]:text-[17px]" : ""}`}
          />

          {shout.audio && <AudioPlayer src={shout.audio} accent={emotion.color} className="mt-3" />}

          {detail && (
            <p className="mt-4 border-b border-line pb-3 text-[15px] text-muted">{fullDate(shout.createdAt)}</p>
          )}

          <div className={`flex items-center justify-between ${detail ? "py-2" : "mt-2"}`}>
            <div className="flex items-center gap-1">
              <ReactionButton myReaction={shout.myReaction} onReact={(type) => onReact?.(shout, type)} size={detail ? "lg" : "md"} />
              {!detail && (
                <Link
                  to={`/shout/${shout._id}#echos`}
                  className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-surface-2 active:scale-95"
                  aria-label={t("Répondre")}
                >
                  <MessageCircle size={17} />
                  {shout.commentsCount > 0 ? compactNumber(shout.commentsCount) : <span className="hidden sm:inline">{t("Répondre")}</span>}
                </Link>
              )}
              <button
                className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-surface-2 active:scale-95"
                onClick={(e) => {
                  e.stopPropagation();
                  shareLink(`/shout/${shout._id}`);
                }}
                aria-label={t("Partager")}
              >
                <Share size={17} />
                <span className="hidden sm:inline">{t("Partager")}</span>
              </button>
              {shout.views > 0 && (
                <span className="flex items-center gap-1 px-2 py-1.5 text-[13px] font-semibold text-muted" title={t("{n} personnes ont vu ce shout", { n: shout.views })}>
                  <ChartNoAxesColumn size={16} />
                  {compactNumber(shout.views)}
                </span>
              )}
            </div>
            <ReactionSummary counts={shout.reactionCounts} />
          </div>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          {reason && (
            <div className="flex items-center gap-3 border-b border-line px-5 pb-3 pt-1 text-[14px] text-muted">
              <Sparkles size={18} className="shrink-0 text-accent" />
              <span>
                <span className="block font-semibold text-ink">{t("Pourquoi je vois ça ?")}</span>
                {t(reason.label)}. {t("Shout met en avant les émotions proches des tiennes et les personnes qui attendent encore un écho.")}
              </span>
            </div>
          )}
          <SheetAction
            icon={Link2}
            label={t("Copier le lien")}
            onClick={async () => {
              setMenuOpen(false);
              await copyLink(`/shout/${shout._id}`);
            }}
          />
          {isMine ? (
            <>
              <SheetAction
                icon={commentsDisabled ? MessageCircle : MessageCircleOff}
                label={commentsDisabled ? t("Réactiver les échos") : t("Désactiver les échos")}
                onClick={toggleComments}
              />
              {onDelete && (
                <SheetAction icon={Trash2} label={t("Supprimer")} danger onClick={() => { setMenuOpen(false); setConfirm("delete"); }} />
              )}
            </>
          ) : hiddenAuthor ? (
            currentUserId && (
              <>
                <SheetAction icon={ThumbsDown} label={t("Pas intéressé")} onClick={notInterested} />
                <SheetAction icon={Flag} label={t("Signaler ce shout")} danger onClick={() => { setMenuOpen(false); setReportOpen(true); }} />
              </>
            )
          ) : (
            currentUserId && (
              <>
                <SheetAction icon={ThumbsDown} label={t("Pas intéressé")} onClick={notInterested} />
                <SheetAction icon={Flag} label={t("Signaler ce shout")} danger onClick={() => { setMenuOpen(false); setReportOpen(true); }} />
                <SheetAction icon={Ban} label={t("Bloquer {name}", { name: author.username })} danger onClick={() => { setMenuOpen(false); setConfirm("block"); }} />
              </>
            )
          )}
        </div>
      </Sheet>
      <Confirm
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onDelete(shout);
        }}
        title={t("Supprimer ce shout ?")}
        description={t("Cette action est définitive. Le shout disparaîtra de ton profil et du fil.")}
        confirmLabel={t("Supprimer")}
        danger
      />
      <Confirm
        open={confirm === "block"}
        onClose={() => setConfirm(null)}
        onConfirm={block}
        title={t("Bloquer {name} ?", { name: author.username })}
        description={t("Vous ne verrez plus vos contenus respectifs et ne pourrez plus vous écrire. Cette personne ne sera pas prévenue.")}
        confirmLabel={t("Bloquer")}
        danger
      />
      <ReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        target={{ type: "shout", id: shout._id }}
      />
    </article>
  );
}

export default memo(ShoutCard);
