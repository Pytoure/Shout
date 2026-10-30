import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Feather } from "lucide-react";
import { toast } from "react-toastify";
import MaybeShell from "../components/layout/MaybeShell";
import PageHeader from "../components/layout/PageHeader";
import Echoes from "../components/shout/Echoes";
import ShoutCard from "../components/shout/ShoutCard";
import EmptyState from "../components/ui/EmptyState";
import { ShoutSkeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import useShoutActions from "../hooks/useShoutActions";
import { t } from "../i18n";
import { shoutsApi } from "../lib/api";
import { getEmotion } from "../lib/constants";

export default function ShoutDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let alive = true;
    setState("loading");
    shoutsApi
      .get(id)
      .then((s) => {
        if (!alive) return;
        setItems([s]);
        setState("ready");
      })
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [id]);

  const setList = useCallback((updater) => setItems((list) => (typeof updater === "function" ? updater(list) : updater)), []);
  const actions = useShoutActions(setList, user?._id);
  const shout = items[0];
  const emotion = useMemo(() => getEmotion(shout?.emotion), [shout?.emotion]);

  // Si le shout est supprimé ou l'auteur bloqué, on sort.
  useEffect(() => {
    if (state === "ready" && !shout) navigate(-1);
  }, [state, shout, navigate]);

  const onReact = (s, type) => {
    if (!isAuthenticated) {
      toast(t("Connecte-toi pour réagir"));
      return navigate("/login", { state: { from: `/shout/${id}` } });
    }
    actions.react(s, type);
  };

  return (
    <MaybeShell>
      <PageHeader title={t("Shout")} />
      {state === "loading" && <ShoutSkeleton />}
      {state === "error" && (
        <EmptyState
          icon={Feather}
          title={t("Ce shout n'existe plus")}
          description={t("Il a peut-être été supprimé par son auteur.")}
          action={<Link to="/" className="btn btn-primary btn-md">{t("Retour")}</Link>}
        />
      )}
      {shout && (
        <>
          <div style={{ background: `linear-gradient(180deg, ${emotion.color}14 0%, transparent 260px)` }}>
            <ShoutCard
              shout={shout}
              currentUserId={user?._id}
              onReact={onReact}
              onDelete={actions.remove}
              onBlockAuthor={actions.hideAuthor}
              onNotInterested={() => (window.history.length > 1 ? navigate(-1) : navigate("/landing"))}
              detail
            />
          </div>
          <Echoes shout={shout} />
        </>
      )}
      {shout && !isAuthenticated && (
        <div className="p-6 text-center">
          <p className="font-display text-lg font-bold">{t("Toi aussi, balance ce que t'as en tête")}</p>
          <Link to="/register" className="btn btn-spark btn-md mt-4">{t("Rejoindre Shout")}</Link>
        </div>
      )}
    </MaybeShell>
  );
}
