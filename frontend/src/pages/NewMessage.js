import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { toast } from "react-toastify";
import AppShell from "../components/layout/AppShell";
import PageHeader from "../components/layout/PageHeader";
import Avatar from "../components/ui/Avatar";
import Spinner from "../components/ui/Spinner";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n";
import { conversationsApi, usersApi } from "../lib/api";

export default function NewMessage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState(null);

  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    setLoading(true);
    const id = setTimeout(() => {
      usersApi
        .search(q.trim())
        .then((list) => setResults(list.filter((u) => u._id !== user?._id)))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(id);
  }, [q, user?._id]);

  const open = async (u) => {
    setOpening(u._id);
    try {
      const conv = await conversationsApi.start(u._id);
      navigate(`/messages/${conv._id}`, { replace: true });
    } catch (err) {
      toast.error(err.message);
      setOpening(null);
    }
  };

  return (
    <AppShell>
      <PageHeader title={t("Nouveau message")} />
      <div className="border-b border-line p-4">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Rechercher une personne…")}
            className="input pl-11"
            aria-label={t("Rechercher une personne…")}
          />
        </div>
      </div>
      {loading && <div className="flex justify-center py-6 text-muted"><Spinner /></div>}
      {!loading && q.trim().length >= 2 && results.length === 0 && (
        <p className="px-4 py-8 text-center text-[15px] text-muted">{t("Aucun résultat")}</p>
      )}
      <ul>
        {results.map((u) => (
          <li key={u._id}>
            <button onClick={() => open(u)} disabled={Boolean(opening)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2/60">
              <Avatar user={u} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{u.username}</span>
                {u.isFollowing && <span className="block text-[13px] text-muted">{t("Tu suis cette personne")}</span>}
              </span>
              {opening === u._id && <Spinner size={18} />}
            </button>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
