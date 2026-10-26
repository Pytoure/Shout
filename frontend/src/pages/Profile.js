import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { BellRing, CalendarDays, ChartSpline, Feather, Grid3x3, LogOut, Play, Settings, Share, UserRound } from "lucide-react";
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
import { postsApi, shoutsApi, usersApi } from "../lib/api";
import { compactNumber, plural } from "../lib/format";
import { enablePush, isPushConfigured } from "../lib/push";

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
  if (!posts.length) return <EmptyState emoji="📷" title="Aucune publication" description="Les photos et vidéos partagées apparaîtront ici." />;

  return (
    <div className="grid grid-cols-3 gap-0.5">
      {posts.map((p) => (
        <Link key={p._id} to={`/post/${p._id}`} className="group relative aspect-square overflow-hidden bg-surface-2">
          {p.mediaType === "video" ? (
            <>
              <video src={`${p.mediaUrl}#t=0.1`} className="h-full w-full object-cover" muted preload="metadata" playsInline />
              <Play size={18} className="absolute right-2 top-2 text-white drop-shadow" fill="currentColor" />
            </>
          ) : (
            <img src={p.mediaUrl} alt={p.caption || ""} className="h-full w-full object-cover" loading="lazy" />
          )}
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

  useEffect(() => {
    let alive = true;
    setProfile(null);
    setError(null);
    (isMe ? usersApi.me() : usersApi.get(id))
      .then((p) => {
        if (!alive) return;
        setProfile(p);
        if (isMe) updateUser(p);
      })
      .catch((err) => alive && setError(err));
    return () => {
      alive = false;
    };
  }, [id, isMe, updateUser]);

  const fetchShouts = useCallback((before) => shoutsApi.byUser(profileId, { before }), [profileId]);
  const shouts = useInfiniteList(fetchShouts, [profileId]);
  const { react, remove } = useShoutActions(shouts.setItems, me?._id);

  const toggleFollow = async () => {
    if (followBusy) return;
    setFollowBusy(true);
    const was = profile.isFollowing;
    setProfile((p) => ({ ...p, isFollowing: !was, followersCount: p.followersCount + (was ? -1 : 1) }));
    try {
      const res = await usersApi.toggleFollow(profile._id);
      setProfile((p) => ({ ...p, isFollowing: res.following, followersCount: res.followersCount }));
    } catch (err) {
      setProfile((p) => ({ ...p, isFollowing: was, followersCount: p.followersCount + (was ? 1 : -1) }));
      toast.error(err.message);
    } finally {
      setFollowBusy(false);
    }
  };

  const turnOnPush = async () => {
    setMenuOpen(false);
    const token = await enablePush();
    toast(token ? "Notifications activées 🔔" : "Impossible d'activer les notifications sur cet appareil");
  };

  if (error) {
    return (
      <AppShell>
        <PageHeader title="Profil" />
        <EmptyState icon={UserRound} title="Ce compte n'existe pas" description="Il a peut-être été supprimé ou le lien est incorrect." action={<Link to="/landing" className="btn btn-primary btn-md">Retour à l'accueil</Link>} />
      </AppShell>
    );
  }

  const joined = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
    : null;

  return (
    <AppShell>
      <PageHeader
        title={profile?.username || "Profil"}
        subtitle={shouts.loading ? undefined : shouts.hasMore ? `${shouts.items.length}+ shouts` : plural(shouts.items.length, "shout")}
        back={!isMe}
        right={
          isMe ? (
            <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Paramètres"><Settings size={21} /></button>
          ) : (
            <button className="icon-btn" onClick={() => shareLink(`/u/${id}`, profile?.username)} aria-label="Partager le profil"><Share size={20} /></button>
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
                  <Link to="/gem" className="btn btn-outline btn-sm" aria-label="Mon GEM"><ChartSpline size={16} /> GEM</Link>
                  <Link to="/edit-profile" className="btn btn-outline btn-sm">Éditer le profil</Link>
                </>
              ) : (
                <button
                  onClick={toggleFollow}
                  className={`btn btn-sm min-w-[104px] ${profile.isFollowing ? "btn-outline" : "btn-primary"}`}
                >
                  {profile.isFollowing ? "Abonné" : "Suivre"}
                </button>
              )}
            </div>
          </div>

          <h2 className="mt-3 font-display text-[22px] font-extrabold leading-tight">{profile.username}</h2>
          {profile.bio ? (
            <p className="mt-2 whitespace-pre-line text-[15px]">{profile.bio}</p>
          ) : (
            isMe && <Link to="/edit-profile" className="mt-2 inline-block text-[15px] text-accent">+ Ajouter une bio</Link>
          )}
          {joined && (
            <p className="mt-2 flex items-center gap-1.5 text-[14px] text-muted"><CalendarDays size={15} /> A rejoint Shout en {joined}</p>
          )}
          <div className="mt-3 flex gap-5 text-[14px]">
            <span><b className="text-ink">{compactNumber(profile.followingCount || 0)}</b> <span className="text-muted">abonnements</span></span>
            <span><b className="text-ink">{compactNumber(profile.followersCount || 0)}</b> <span className="text-muted">{profile.followersCount > 1 ? "abonnés" : "abonné"}</span></span>
          </div>
        </motion.section>
      )}

      <div className="glass sticky top-[53px] z-30 mt-3 flex border-b border-line" role="tablist">
        {[
          { key: "shouts", label: "Shouts", icon: Feather },
          { key: "media", label: "Médias", icon: Grid3x3 },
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
              title={isMe ? "Tu n'as encore rien shouté" : "Aucun shout pour le moment"}
              description={isMe ? "Ton premier shout n'attend que toi." : undefined}
              action={isMe && <Link to="/createshout" className="btn btn-spark btn-md">Écrire mon premier shout</Link>}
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

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Paramètres">
        <div className="pb-3">
          <SheetAction icon={UserRound} label="Modifier le profil" onClick={() => { setMenuOpen(false); navigate("/edit-profile"); }} />
          <SheetAction icon={ChartSpline} label="Mon GEM émotionnel" onClick={() => { setMenuOpen(false); navigate("/gem"); }} />
          {isPushConfigured() && <SheetAction icon={BellRing} label="Activer les notifications push" onClick={turnOnPush} />}
          <SheetAction icon={LogOut} label="Se déconnecter" danger onClick={() => { setMenuOpen(false); logout(); }} />
        </div>
      </Sheet>
    </AppShell>
  );
}
