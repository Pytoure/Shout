import React, { memo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Ellipsis, Link2, Share, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { getCategory, getEmotion } from "../../lib/constants";
import { fullDate, timeAgo } from "../../lib/format";
import Avatar from "../ui/Avatar";
import Confirm from "../ui/Confirm";
import Sheet, { SheetAction } from "../ui/Sheet";
import AudioPlayer from "./AudioPlayer";
import ReactionButton, { ReactionSummary } from "./ReactionButton";
import RichText from "./RichText";

export async function shareLink(path, title = "Shout") {
  const url = `${window.location.origin}${path}`;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else {
      await navigator.clipboard.writeText(url);
      toast("Lien copié dans le presse-papiers");
    }
  } catch {
    /* partage annulé */
  }
}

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

function ShoutCard({ shout, currentUserId, onReact, onDelete, detail = false }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const author = shout.user || {};
  const authorId = author._id || author.id;
  const isMine = currentUserId && authorId === currentUserId;
  const emotion = getEmotion(shout.emotion);
  const category = getCategory(shout.category);

  const openDetail = (e) => {
    // Ignore les clics venant des portails (menus) et les sélections de texte.
    if (detail || !e.currentTarget.contains(e.target) || window.getSelection()?.toString()) return;
    if (e.target.closest("a,button,audio,[role=slider]")) return;
    navigate(`/shout/${shout._id}`);
  };

  return (
    <article
      onClick={openDetail}
      className={`relative border-b border-line px-4 transition-colors ${detail ? "py-4" : "cursor-pointer py-3 hover:bg-surface-2/40"}`}
    >
      <div className="flex gap-3">
        <Link to={`/u/${authorId}`} className="shrink-0" aria-label={`Profil de ${author.username}`}>
          <Avatar user={author} size={detail ? "lg" : "md"} />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className={`min-w-0 flex-1 ${detail ? "" : "flex flex-wrap items-center gap-x-1.5"}`}>
              <Link to={`/u/${authorId}`} className="truncate text-[15px] font-bold hover:underline">
                {author.username || "Utilisateur"}
              </Link>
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
              aria-label="Plus d'options"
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
              <button
                className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-surface-2 active:scale-95"
                onClick={(e) => {
                  e.stopPropagation();
                  shareLink(`/shout/${shout._id}`);
                }}
                aria-label="Partager"
              >
                <Share size={17} />
                <span className="hidden sm:inline">Partager</span>
              </button>
            </div>
            <ReactionSummary counts={shout.reactionCounts} />
          </div>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          <SheetAction
            icon={Link2}
            label="Copier le lien"
            onClick={async () => {
              setMenuOpen(false);
              await navigator.clipboard?.writeText(`${window.location.origin}/shout/${shout._id}`);
              toast("Lien copié");
            }}
          />
          {isMine && onDelete && (
            <SheetAction
              icon={Trash2}
              label="Supprimer"
              danger
              onClick={() => {
                setMenuOpen(false);
                setConfirmOpen(true);
              }}
            />
          )}
        </div>
      </Sheet>
      <Confirm
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          onDelete(shout);
        }}
        title="Supprimer ce shout ?"
        description="Cette action est définitive. Le shout disparaîtra de ton profil et du fil."
        confirmLabel="Supprimer"
        danger
      />
    </article>
  );
}

export default memo(ShoutCard);
