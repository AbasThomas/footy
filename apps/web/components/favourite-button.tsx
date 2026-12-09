"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface FavouriteTarget {
  teamSlug?: string;
  teamName?: string;
  teamLogo?: string;
  teamCountry?: string;
}

/**
 * Follow/unfollow a team. Works for guests (prompts sign-in) and toggles
 * against the user's favourites. Determines "following" state by matching
 * the favourite's team name client-side.
 */
export function FavouriteButton({ target, compact }: { target: FavouriteTarget; compact?: boolean }) {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  const favourites = useQuery({
    queryKey: ["favourites", user?.id],
    queryFn: () => api.myFavourites(token!),
    enabled: !!token,
    staleTime: 30_000,
  });

  const following = (favourites.data ?? []).some((f) => {
    const fav = f as { team?: { name?: string; slug?: string } | null };
    if (target.teamSlug && fav.team?.slug === target.teamSlug) return true;
    if (target.teamName && fav.team?.name?.toLowerCase() === target.teamName.toLowerCase())
      return true;
    return false;
  });

  if (!user) {
    return (
      <Link
        href="/login"
        className={compact ? "text-xs text-pitch hover:underline" : "text-xs text-zinc-500 hover:text-zinc-300"}
      >
        + Follow
      </Link>
    );
  }

  const toggle = async () => {
    if (!token || pending) return;
    setPending(true);
    try {
      if (following) {
        const fav = (favourites.data ?? []).find((f) => {
          const t = (f as { team?: { name?: string; slug?: string } | null }).team;
          return (
            (target.teamSlug && t?.slug === target.teamSlug) ||
            (target.teamName && t?.name?.toLowerCase() === target.teamName.toLowerCase())
          );
        }) as { id: string } | undefined;
        if (fav) await api.removeFavourite(token, fav.id);
      } else {
        await api.addFavourite(token, target);
      }
      await queryClient.invalidateQueries({ queryKey: ["favourites"] });
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={pending}
      className={
        compact
          ? `text-xs font-medium ${following ? "text-pitch" : "text-zinc-500 hover:text-zinc-300"}`
          : `rounded-md border px-2.5 py-1 text-xs font-medium ${
              following
                ? "border-pitch/50 bg-pitch/10 text-pitch"
                : "border-edge text-zinc-400 hover:border-zinc-500"
            }`
      }
    >
      {pending ? "…" : following ? "✓ Following" : "+ Follow"}
    </button>
  );
}
