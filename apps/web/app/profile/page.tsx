"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { MatchCard } from "@/components/match-card";
import type { Fixture } from "@/lib/types";

interface Favourite {
  id: string;
  team?: { id: string; name: string; logoUrl?: string | null; slug?: string } | null;
  competition?: { id: string; name: string; logoUrl?: string | null; slug?: string } | null;
}

interface HistoryEntry {
  id: string;
  watchedAt: string;
  fixture: Fixture;
}

export default function ProfilePage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const favourites = useQuery({
    queryKey: ["favourites", user?.id],
    queryFn: () => api.myFavourites(token!) as Promise<Favourite[]>,
    enabled: !!token,
  });

  useEffect(() => {
    if (!token) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/users/me/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then(setHistory)
      .catch(() => {});
  }, [token]);

  const removeFavourite = async (id: string) => {
    if (!token) return;
    await api.removeFavourite(token, id).catch(() => {});
    await queryClient.invalidateQueries({ queryKey: ["favourites"] });
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-edge bg-surface p-8 text-center">
        <p className="font-medium">Sign in to view your profile</p>
        <Link href="/login" className="mt-3 inline-block text-sm text-pitch hover:underline">
          Sign in
        </Link>
      </div>
    );
  }

  const favs = favourites.data ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{user.username ?? user.email}</h1>
          <p className="text-sm text-zinc-500">
            {user.email} · <span className="uppercase">{user.role}</span>
          </p>
        </div>
        <Link
          href="/notifications"
          className="rounded-md border border-edge px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500"
        >
          Notifications
        </Link>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">
          My teams & competitions ({favs.length})
        </h2>
        {favourites.isLoading ? (
          <div className="h-20 animate-pulse rounded-xl border border-edge bg-surface" />
        ) : favs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-edge bg-surface p-6 text-center">
            <p className="text-sm text-zinc-400">You&apos;re not following anything yet.</p>
            <p className="mt-1 text-xs text-zinc-600">
              Open any match and tap <span className="text-pitch">+ Follow</span> next to a team.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {favs.map((f) => {
              const entity = f.team ?? f.competition;
              if (!entity) return null;
              return (
                <li
                  key={f.id}
                  className="flex items-center gap-3 rounded-lg border border-edge bg-surface px-4 py-3"
                >
                  {entity.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entity.logoUrl} alt="" className="h-8 w-8 object-contain" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-zinc-400">
                      {entity.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entity.name}</p>
                    <p className="text-[11px] uppercase text-zinc-600">
                      {f.team ? "Team" : "Competition"}
                    </p>
                  </div>
                  <button
                    onClick={() => removeFavourite(f.id)}
                    className="text-xs text-zinc-500 hover:text-red-400"
                    aria-label={`Unfollow ${entity.name}`}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">
          Watch history
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-zinc-500">Matches you watch will show up here.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((h) => (
              <MatchCard key={h.id} fixture={h.fixture} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
