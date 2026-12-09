"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { MatchCard } from "@/components/match-card";
import type { Fixture } from "@/lib/types";

export default function ProfilePage() {
  const { token, user } = useAuth();
  const [favourites, setFavourites] = useState<unknown[]>([]);
  const [history, setHistory] = useState<{ id: string; watchedAt: string; fixture: Fixture }[]>([]);

  useEffect(() => {
    if (!token) return;
    api.myFavourites(token).then(setFavourites).catch(() => {});
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/users/me/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then(setHistory)
      .catch(() => {});
  }, [token]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-edge bg-surface p-8 text-center">
        <p className="font-medium">Sign in to view your profile</p>
        <a href="/login" className="mt-3 inline-block text-sm text-pitch hover:underline">
          Sign in
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{user.username ?? user.email}</h1>
        <p className="text-sm text-zinc-500">
          {user.email} · <span className="uppercase">{user.role}</span>
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">
          Favourites ({favourites.length})
        </h2>
        {favourites.length === 0 ? (
          <p className="text-sm text-zinc-500">No favourites yet.</p>
        ) : (
          <pre className="overflow-x-auto rounded-lg border border-edge bg-surface p-4 text-xs text-zinc-400">
            {JSON.stringify(favourites, null, 2)}
          </pre>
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
