import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Ellipsis, ImageOff, Link2, Share, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import MaybeShell from "../components/layout/MaybeShell";
import PageHeader from "../components/layout/PageHeader";
import { ReactionSummary } from "../components/shout/ReactionButton";
import { shareLink } from "../components/shout/ShoutCard";
import Avatar from "../components/ui/Avatar";
import Confirm from "../components/ui/Confirm";
import EmptyState from "../components/ui/EmptyState";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { postsApi } from "../lib/api";
import { sendOrQueue } from "../lib/outbox";
import { toggleFollow } from "../lib/follow";
import { notifyQueued } from "../lib/offlineToast";
import { REACTIONS, getEmotion } from "../lib/constants";
import { fullDate, timeAgo } from "../lib/format";
import { t, tp } from "../i18n";
import { imageUrl, videoPoster, videoUrl } from "../lib/media";
import PostComments from "../components/media/PostComments";

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [post, setPost] = useState(null);
  const [error, setError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setPost(null);
    setError(false);
    postsApi.get(id).then((p) => alive && setPost(p)).catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [id]);

  const requireAuth = () => {
    if (isAuthenticated) return true;
    toast(t("Connecte-toi pour interagir"));
    navigate("/login", { state: { from: `/post/${id}` } });
    return false;
  };

  const react = async (type) => {
    if (!requireAuth()) return;
    const before = post;
    const prev = post.myReaction;
    const next = prev === type ? null : type;
    const counts = { ...post.reactionCounts };
    if (prev) counts[prev] = Math.max(0, counts[prev] - 1);
    if (next) counts[next] = (counts[next] || 0) + 1;
    setPost({ ...post, myReaction: next, reactionCounts: counts });
    try {
      const { queued, data: res } = await sendOrQueue({ method: "post", url: "/posts/react", data: { postId: post._id, type } });
      if (queued) return notifyQueued();
      setPost((p) => ({ ...p, ...res }));
    } catch (err) {
      setPost(before);
      toast.error(err.message);
    }
  };

  const follow = async () => {
    if (!requireAuth()) return;
    const was = post.user.isFollowed;
    setPost((p) => ({ ...p, user: { ...p.user, isFollowed: !was } }));
    try {
      const res = await toggleFollow(post.user._id);
      if (!res.queued) setPost((p) => ({ ...p, user: { ...p.user, isFollowed: res.following } }));
    } catch (err) {
      setPost((p) => ({ ...p, user: { ...p.user, isFollowed: was } }));
      toast.error(err.message);
    }
  };

  const remove = async () => {
    setConfirmOpen(false);
    try {
      await postsApi.remove(post._id);
      toast(t("Publication supprimée"));
      navigate("/profile", { replace: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const isMine = post && user?._id === post.user?._id;

  return (
    <MaybeShell>
      <PageHeader title={t("Publication")} />
      {error ? (
        <EmptyState icon={ImageOff} title={t("Publication introuvable")} description={t("Elle a peut-être été supprimée.")} action={<Link to="/" className="btn btn-primary btn-md">{t("Retour")}</Link>} />
      ) : !post ? (
        <div>
          <div className="flex items-center gap-3 p-4"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-4 w-32" /></div>
          <Skeleton className="aspect-square w-full rounded-none" />
        </div>
      ) : (
        <article>
          <div className="flex items-center gap-3 px-4 py-3">
            <Link to={`/u/${post.user?._id}`}><Avatar user={post.user} size="sm" className="!h-9 !w-9" /></Link>
            <div className="min-w-0 flex-1">
              <Link to={`/u/${post.user?._id}`} className="text-[15px] font-semibold hover:underline">{post.user?.username}</Link>
              {!isMine && post.user && (
                <button onClick={follow} className={`ml-2 text-[14px] font-semibold ${post.user.isFollowed ? "text-muted" : "text-accent"}`}>
                  · {post.user.isFollowed ? t("Abonné") : t("Suivre")}
                </button>
              )}
            </div>
            <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label={t("Options")}><Ellipsis size={20} /></button>
          </div>

          <div className="flex max-h-[80vh] items-center justify-center bg-black">
            {post.mediaType === "video" ? (
              <video src={videoUrl(post.mediaUrl, 1080)} poster={videoPoster(post.mediaUrl)} controls playsInline preload="metadata" className="max-h-[80vh] w-full" />
            ) : (
              <img src={imageUrl(post.mediaUrl, 1080)} alt={post.caption || t("Publication")} className="max-h-[80vh] w-full object-contain" decoding="async" />
            )}
          </div>

          <div className="px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {REACTIONS.map((r) => (
                  <button
                    key={r.key}
                    onClick={() => react(r.key)}
                    className={`flex h-10 w-10 items-center justify-center rounded-full text-[22px] transition active:scale-75 ${post.myReaction === r.key ? "bg-surface-2 scale-110" : "opacity-80 grayscale-[40%] hover:opacity-100 hover:grayscale-0"}`}
                    aria-label={r.label}
                    aria-pressed={post.myReaction === r.key}
                  >
                    {r.emoji}
                  </button>
                ))}
              </div>
              <button className="icon-btn" onClick={() => shareLink(`/post/${post._id}`)} aria-label={t("Partager")}><Share size={21} /></button>
            </div>
            <ReactionSummary counts={post.reactionCounts} className="mt-1" />

            {post.caption && (
              <p className="mt-2 whitespace-pre-line text-[15px]">
                <Link to={`/u/${post.user?._id}`} className="mr-1.5 font-semibold">{post.user?.username}</Link>
                {post.caption}
              </p>
            )}
            {(post.tags?.length > 0 || post.emotions?.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1.5 text-[14px]">
                {post.tags.map((tag) => <span key={tag} className="font-medium text-accent">#{tag}</span>)}
                {post.emotions.map((e) => {
                  const emo = getEmotion(e);
                  return <span key={e} className="rounded-full px-2 text-[13px] font-semibold" style={{ backgroundColor: `${emo.color}1f`, color: emo.color }}>{emo.emoji} {emo.label}</span>;
                })}
              </div>
            )}
            <time className="mt-3 block text-[12px] uppercase tracking-wide text-subtle" title={fullDate(post.createdAt)}>{timeAgo(post.createdAt)}</time>
          </div>
          <section className="border-t border-line">
            <h2 className="px-4 pb-1 pt-4 font-display text-[17px] font-bold">{tp(post.commentsCount || 0, "{n} commentaire", "{n} commentaires")}</h2>
            <PostComments post={post} onDelta={(d) => setPost((p) => ({ ...p, commentsCount: Math.max(0, (p.commentsCount || 0) + d) }))} className="pb-24 sm:pb-4" />
          </section>
        </article>
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <div className="py-2">
          <SheetAction icon={Link2} label={t("Copier le lien")} onClick={async () => { setMenuOpen(false); await navigator.clipboard?.writeText(window.location.href); toast(t("Lien copié")); }} />
          {isMine && <SheetAction icon={Trash2} label={t("Supprimer")} danger onClick={() => { setMenuOpen(false); setConfirmOpen(true); }} />}
        </div>
      </Sheet>
      <Confirm open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={remove} title={t("Supprimer la publication ?")} description={t("Cette action est définitive.")} confirmLabel={t("Supprimer")} danger />
    </MaybeShell>
  );
}
