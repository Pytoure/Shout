import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Ban, BellRing, CalendarDays, ChartSpline, Ellipsis, Feather, Flag, Grid3x3, LifeBuoy, LogOut, Play, Send, Settings, Share, UserRound } from "lucide-react";
import ReportSheet from "../components/safety/ReportSheet";
import Confirm from "../components/ui/Confirm";
import { locale, t } from "../i18n";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import InfiniteSentinel from "../components/InfiniteSentinel";
import ShoutCard, { shareLink } from "../components/shout/ShoutCard";
import Avatar from "../components/ui/Avatar";
import EmptyState from "../components/ui/EmptyState";
import Sheet, { SheetAction } from "../components/ui/Sheet";
import { ShoutSkeleton, Skeleton } from "../components/ui/Skeleton";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import useInfiniteList from "../hooks/useInfiniteList";
import useShoutActions from "../hooks/useShoutActions";
import { conversationsApi, postsApi, shoutsApi, usersApi } from "../lib/api";
import { readCache, writeCache } from "../lib/cache";
import { compactNumber, plural } from "../lib/format";
import { enablePush, pushStatus } from "../lib/push";
import { FOLLOW_EVENT, toggleFollow as followRequest } from "../lib/follow";
import { imageUrl, videoPoster } from "../lib/media";
import { MultiBadge } from "../components/media/MediaCarousel";

function ProfileHeaderSkeleton() {
  return (
    <div className="px-4 pb-4">
      <Skeleton className="-mx-4 h-28 rounded-none sm:h-36" />
      <Skeleton className="-mt-12 h-24 w-24 rounded-full ring-4 ring-bg" />
      <Skeleton className="mt-4 h-5 w-40" />
      <Skeleton className="mt-2 h-4 w-64" />
    </div>
  );
}

function MediaGrid({ userId }) {
  const [posts, setPosts] = useState(null);
  useEffect(() => {
    let alive = true;
    postsApi.byUser(userId).then((p) => alive && setPosts(p)).catch(() => alive && setPosts([]));
    return () => {
      alive = false;
    };
  }, [userId]);

  if (!posts) return <div className="flex justify-center py-12 text-muted"><Spinner /></div>;
  if (!posts.length) return <EmptyState emoji="📷" title={t("Aucune publication")} description={t("Les photos et vidéos partagées apparaîtront ici.")} />;

  return (
    <div className="grid grid-cols-3 gap-0.5">
      {posts.map((p) => (
        <Link key={p._id} to={`/post/${p._id}`} className="group relative aspect-square overflow-hidden bg-surface-2">
          {p.mediaType === "video" ? (
            <>
              {videoPoster(p.mediaUrl, 360) ? (
                <img src={videoPoster(p.mediaUrl, 360)} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
              ) : (
                <video src={`${p.mediaUrl}#t=0.1`} className="h-full w-full object-cover" muted preload="metadata" playsInline />
              )}
              {p.media?.length > 1 ? null : <Play size={18} className="absolute right-2 top-2 text-white drop-shadow" fill="currentColor" />}
            </>
          ) : (
            <img src={imageUrl(p.mediaUrl, 360)} alt={p.caption || ""} className="h-full w-full object-cover" loading="lazy" decoding="async" />
          )}
          {p.media?.length > 1 && <MultiBadge className="absolute right-2 top-2" />}
          <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/20" />
        </Link>
      ))}
    </div>
  );
}

export default function Profile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: me, logout, updateUser } = useAuth();
  const isMe = !id || id === me?._id;
  const profileId = isMe ? me?._id : id;

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("shouts");
  const [menuOpen, setMenuOpen] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [otherMenu, setOtherMenu] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    let alive = true;
    const key = `profile:${isMe ? "me" : id}`;
    setProfile(readCache(key)?.data || null);
    setError(null);
    (isMe ? usersApi.me() : usersApi.get(id))
      .then((p) => {
        if (!alive) return;
        setProfile(p);
        writeCache(key, p);
        if (isMe) updateUser(p);
      })
      .catch((err) => alive && !(err.offline && readCache(key)) && setError(err));
    return () => {
      alive = false;
    };
  }, [id, isMe, updateUser]);

  const fetchShouts = useCallback((before) => shoutsApi.byUser(profileId, { before }), [profileId]);
  const shouts = useInfiniteList(fetchShouts, [profileId], { cacheKey: `profile-shouts:${profileId}` });
  const { react, remove } = useShoutActions(shouts.setItems, me?._id);

  // Synchronisation : un abonnement fait ailleurs (vidéos, publication) met à jour ce profil,
  // et mon propre profil voit son nombre d'abonnements bouger.
  useEffect(() => {
    const onFollow = ({ detail: d }) => {
      setProfile((p) => {
        if (!p) return p;
        if (isMe && typeof d.followingCount === "number") return { ...p, followingCount: d.followingCount };
        if (p._id === d.userId) return { ...p, isFollowing: d.following, followersCount: d.followersCount };
        return p;
      });
    };
    window.addEventListener(FOLLOW_EVENT, onFollow);
    return () => window.removeEventListener(FOLLOW_EVENT, onFollow);
  }, [isMe]);

  const toggleFollow = async () => {
    if (followBusy) return;
    setFollowBusy(true);
    const was = profile.isFollowing;
    const before = profile.followersCount || 0;
    setProfile((p) => ({ ...p, isFollowing: !was, followersCount: Math.max(0, before + (was ? -1 : 1)) }));
    try {
      await followRequest(profile._id);
    } catch (err) {
      setProfile((p) => ({ ...p, isFollowing: was, followersCount: before }));
      toast.error(err.message);
    } finally {
      setFollowBusy(false);
    }
  };

  const turnOnPush = async () => {
    setMenuOpen(false);
    const token = await enablePush();
    toast(token ? t("Notifications activées 🔔") : t("Impossible d'activer les notifications sur cet appareil"));
  };

  const openConversation = async () => {
    setOpening(true);
    try {
      const conv = await conversationsApi.start(profile._id);
      navigate(`/messages/${conv._id}`);
    } catch (err) {
      toast.error(err.message);
      setOpening(false);
    }
  };

  const toggleBlock = async () => {
    setConfirmBlock(false);
    try {
      const res = await usersApi.toggleBlock(profile._id);
      setProfile((p) => ({
        ...p,
        isBlocked: res.blocked,
        isFollowing: res.blocked ? false : p.isFollowing,
        followersCount: res.followersCount ?? p.followersCount,
      }));
      if (typeof res.followingCount === "number") updateUser({ followingCount: res.followingCount });
      toast(res.blocked ? t("{name} est bloqué·e", { name: profile.username }) : t("{name} est débloqué·e", { name: profile.username }));
      if (res.blocked) shouts.setItems([]);
      else shouts.refresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return (
      <AppShell>
        <PageHeader title={t("Profil")} />
        <EmptyState icon={UserRound} title={t("Ce compte n'existe pas")} description={t("Il a peut-être été supprimé ou le lien est incorrect.")} action={<Link to="/landing" className="btn btn-primary btn-md">{t("Retour à l'accueil")}</Link>} />
      </AppShell>
    );
  }

  const joined = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(locale, { month: "long", year: "numeric" })
    : null;

  return (
    <AppShell>
      <PageHeader
        title={profile?.username || t("Profil")}
        subtitle={shouts.loading ? undefined : shouts.hasMore ? t("{n}+ shouts", { n: shouts.items.length }) : plural(shouts.items.length, "shout")}
        back={!isMe}
        right={
          isMe ? (
            <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label={t("Paramètres")}><Settings size={21} /></button>
          ) : (
            <>
              <button className="icon-btn" onClick={() => shareLink(`/u/${id}`, profile?.username)} aria-label={t("Partager le profil")}><Share size={20} /></button>
              <button className="icon-btn" onClick={() => setOtherMenu(true)} aria-label={t("Plus d'options")} disabled={!profile}><Ellipsis size={20} /></button>
            </>
          )
        }
      />

      {!profile ? (
        <ProfileHeaderSkeleton />
      ) : (
        <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-4 pb-1">
          <div className="-mx-4 h-28 bg-gradient-to-br from-pink-500/30 via-orange-400/25 to-amber-300/30 sm:h-36" />
          <div className="flex items-end justify-between">
            <Avatar user={profile} size="2xl" className="-mt-12 ring-4 ring-bg sm:-mt-16" />
            <div className="flex gap-2 pt-3">
              {isMe ? (
                <>
                  <Link to="/meteo" className="btn btn-outline btn-sm" aria-label={t("Ma Météo")}><ChartSpline size={16} /> {t("Météo")}</Link>
                  <Link to="/edit-profile" className="btn btn-outline btn-sm">{t("Éditer le profil")}</Link>
                </>
              ) : (
                profile.isBlocked ? (
                  <button onClick={toggleBlock} className="btn btn-outline btn-sm text-danger">{t("Débloquer")}</button>
                ) : (
                  <>
                    {profile.dmPolicy !== "none" && (
                      <button onClick={openConversation} disabled={opening} className="btn btn-outline btn-sm" aria-label={t("Envoyer un message")}>
                        <Send size={15} /> <span className="hidden sm:inline">{t("Message")}</span>
                      </button>
                    )}
                    <button
                      onClick={toggleFollow}
                      className={`btn btn-sm min-w-[104px] ${profile.isFollowing ? "btn-outline" : "btn-primary"}`}
                    >
                      {profile.isFollowing ? t("Abonné") : t("Suivre")}
                    </button>
                  </>
                )
              )}
            </div>
          </div>

          <h2 className="mt-3 font-display text-[22px] font-extrabold leading-tight">{profile.username}</h2>
          {profile.bio ? (
            <p className="mt-2 whitespace-pre-line text-[15px]">{profile.bio}</p>
          ) : (
            isMe && <Link to="/edit-profile" className="mt-2 inline-block text-[15px] text-accent">+ {t("Ajouter une bio")}</Link>
          )}
          {joined && (
            <p className="mt-2 flex items-center gap-1.5 text-[14px] text-muted"><CalendarDays size={15} /> {t("A rejoint Shout en {date}", { date: joined })}</p>
          )}
          <div className="mt-3 flex gap-5 text-[14px]">
            <span><b className="text-ink">{compactNumber(profile.followingCount || 0)}</b> <span className="text-muted">{profile.followingCount > 1 ? t("abonnements") : t("abonnement")}</span></span>
            <span><b className="text-ink">{compactNumber(profile.followersCount || 0)}</b> <span className="text-muted">{profile.followersCount > 1 ? t("abonnés") : t("abonné")}</span></span>
          </div>
        </motion.section>
      )}

      <div className="glass sticky top-[53px] z-30 mt-3 flex border-b border-line" role="tablist">
        {[
          { key: "shouts", label: t("Shouts"), icon: Feather },
          { key: "media", label: t("Médias"), icon: Grid3x3 },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className="relative flex h-12 flex-1 items-center justify-center gap-2 text-[15px] hover:bg-surface-2/60">
            <Icon size={17} className={tab === key ? "text-ink" : "text-muted"} />
            <span className={tab === key ? "font-bold" : "font-medium text-muted"}>{label}</span>
            {tab === key && <motion.span layoutId="profile-tab" className="absolute bottom-0 h-1 w-14 rounded-full bg-accent" />}
          </button>
        ))}
      </div>

      {tab === "shouts" ? (
        <>
          {shouts.loading ? (
            Array.from({ length: 3 }, (_, i) => <ShoutSkeleton key={i} />)
          ) : shouts.items.length === 0 ? (
            <EmptyState
              icon={Feather}
              title={isMe ? t("Tu n'as encore rien shouté") : t("Aucun shout pour le moment")}
              description={isMe ? t("Ton premier shout n'attend que toi.") : undefined}
              action={isMe && <Link to="/createshout" className="btn btn-spark btn-md">{t("Écrire mon premier shout")}</Link>}
            />
          ) : (
            shouts.items.map((s) => <ShoutCard key={s._id} shout={s} currentUserId={me?._id} onReact={react} onDelete={remove} />)
          )}
          {!shouts.loading && (
            <InfiniteSentinel onVisible={shouts.loadMore} loading={shouts.loadingMore} hasMore={shouts.hasMore} error={shouts.error} onRetry={shouts.loadMore} />
          )}
        </>
      ) : (
        profileId && <MediaGrid userId={profileId} />
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={t("Paramètres")}>
        <div className="pb-3">
          <SheetAction icon={UserRound} label={t("Modifier le profil")} onClick={() => { setMenuOpen(false); navigate("/edit-profile"); }} />
          <SheetAction icon={ChartSpline} label={t("Ma Météo")} onClick={() => { setMenuOpen(false); navigate("/meteo"); }} />
          <SheetAction icon={Settings} label={t("Paramètres et confidentialité")} onClick={() => { setMenuOpen(false); navigate("/settings"); }} />
          {pushStatus() === "ok" && <SheetAction icon={BellRing} label={t("Activer les notifications push")} onClick={turnOnPush} />}
          <SheetAction icon={LifeBuoy} label={t("Besoin d'aide ?")} onClick={() => { setMenuOpen(false); navigate("/aide"); }} />
          <SheetAction icon={LogOut} label={t("Se déconnecter")} danger onClick={() => { setMenuOpen(false); logout(); }} />
        </div>
      </Sheet>

      <Sheet open={otherMenu} onClose={() => setOtherMenu(false)}>
        <div className="py-2">
          <SheetAction icon={Flag} label={t("Signaler {name}", { name: profile?.username })} danger onClick={() => { setOtherMenu(false); setReportOpen(true); }} />
          <SheetAction
            icon={Ban}
            label={profile?.isBlocked ? t("Débloquer {name}", { name: profile?.username }) : t("Bloquer {name}", { name: profile?.username })}
            danger={!profile?.isBlocked}
            onClick={() => { setOtherMenu(false); profile?.isBlocked ? toggleBlock() : setConfirmBlock(true); }}
          />
        </div>
      </Sheet>
      <Confirm
        open={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        onConfirm={toggleBlock}
        title={t("Bloquer {name} ?", { name: profile?.username })}
        description={t("Vous ne verrez plus vos contenus respectifs et ne pourrez plus vous écrire. Cette personne ne sera pas prévenue.")}
        confirmLabel={t("Bloquer")}
        danger
      />
      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} target={profile ? { type: "user", id: profile._id } : null} />
    </AppShell>
  );
}
