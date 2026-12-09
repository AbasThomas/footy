"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { VideoPlayer } from "@/components/video-player";
import { ChatRoom } from "@/components/chat-room";
import { FavouriteButton } from "@/components/favourite-button";
import { AdSlot } from "@/components/ad-slot";
import { StatusBadge, fixtureKey, isLive, kickoffLabel } from "@/lib/format";
import type { StreamingSource } from "@/lib/types";

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { token, user } = useAuth();
  const [activeSource, setActiveSource] = useState<StreamingSource | null>(null);
  const [mobileTab, setMobileTab] = useState<"info" | "chat">("info");
  const [payLoading, setPayLoading] = useState(false);

  const subscription = useQuery({
    queryKey: ["subscription", user?.id],
    queryFn: () => api.mySubscription(token!),
    enabled: !!token,
    staleTime: 60_000,
  });
  const isPremium =
    subscription.data?.plan === "PREMIUM" &&
    subscription.data?.status === "ACTIVE" &&
    new Date(subscription.data.currentPeriodEnd) > new Date();

  const detail = useQuery({
    queryKey: ["match", id],
    queryFn: () => api.matchDetails(id),
    refetchInterval: (query) =>
      isLive(query.state.data?.status ?? "") ? 20_000 : false,
  });

  const streams = useQuery({
    queryKey: ["streams", id, user?.id ?? "guest"],
    queryFn: () => api.matchStreams(id, token),
  });

  const sources = useMemo(() => {
    const fromDetail = (detail.data as { streams?: StreamingSource[] })?.streams ?? [];
    const list = streams.data?.length ? streams.data : fromDetail;
    return [...list].sort((a, b) => a.priority - b.priority);
  }, [streams.data, detail.data]);

  useEffect(() => {
    if (sources.length && !activeSource) setActiveSource(sources[0]);
  }, [sources, activeSource]);

  // Record watch history for signed-in users.
  useEffect(() => {
    if (token && detail.data) {
      api.recordWatch(token, fixtureKey(detail.data)).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, detail.data?.id]);

  if (detail.isLoading) {
    return (
      <div className="space-y-4">
        <div className="aspect-video w-full animate-pulse rounded-xl border border-edge bg-surface" />
        <div className="h-24 animate-pulse rounded-xl border border-edge bg-surface" />
      </div>
    );
  }

  if (detail.error || !detail.data) {
    return (
      <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-8 text-center">
        <p className="font-medium text-red-300">Match not found</p>
        <p className="mt-1 text-sm text-zinc-500">
          The match may not be synced yet, or the provider is unavailable.
        </p>
        <Link href="/fixtures" className="mt-4 inline-block text-sm text-pitch hover:underline">
          ← Back to fixtures
        </Link>
      </div>
    );
  }

  const m = detail.data;
  const live = isLive(m.status);
  const requiredAccess = (m.access ?? "free").toLowerCase();
  const needsUpgrade = requiredAccess !== "free" && !isPremium;

  const buyPpv = async () => {
    if (!token) {
      window.location.href = "/login?next=" + encodeURIComponent(`/matches/${id}`);
      return;
    }
    setPayLoading(true);
    try {
      const res = await api.initializePayment(token, "PPV", fixtureKey(m));
      window.location.href = res.authorizationUrl;
    } catch {
      setPayLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm text-zinc-500">
          {m.competition?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.competition.logoUrl} alt="" className="h-4 w-4 object-contain" />
          )}
          <span>{m.competition?.name}</span>
          <span>·</span>
          <span>{kickoffLabel(m.kickoffAt)}</span>
          {m.venue && <span className="hidden md:inline">· {m.venue}</span>}
        </div>
        <StatusBadge status={m.status} minute={m.minute} />
      </div>

      {/* Scoreboard */}
      <div className="flex items-center justify-center gap-6 rounded-xl border border-edge bg-surface px-6 py-5">
        <TeamBadge team={m.homeTeam}>
          <FavouriteButton
            compact
            target={{
              teamSlug: m.homeTeam?.slug,
              teamName: m.homeTeam?.name,
              teamLogo: m.homeTeam?.logoUrl,
              teamCountry: m.homeTeam?.country,
            }}
          />
        </TeamBadge>
        <div className="text-center">
          {m.homeScore != null && m.awayScore != null ? (
            <div className="text-3xl font-bold tabular-nums">
              {m.homeScore} – {m.awayScore}
            </div>
          ) : (
            <div className="text-lg font-medium text-zinc-500">vs</div>
          )}
          {live && m.minute != null && (
            <div className="mt-1 text-xs font-semibold text-red-400">{m.minute}&apos;</div>
          )}
        </div>
        <TeamBadge team={m.awayTeam}>
          <FavouriteButton
            compact
            target={{
              teamSlug: m.awayTeam?.slug,
              teamName: m.awayTeam?.name,
              teamLogo: m.awayTeam?.logoUrl,
              teamCountry: m.awayTeam?.country,
            }}
          />
        </TeamBadge>
      </div>

      {/* Access gate banner */}
      {needsUpgrade && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pitch/40 bg-pitch/5 px-5 py-4">
          <div>
            <p className="text-sm font-semibold">
              {requiredAccess === "ppv" ? "Pay-per-view match" : "Premium stream"}
            </p>
            <p className="text-xs text-zinc-400">
              {requiredAccess === "ppv"
                ? "Unlock this match with a one-time purchase."
                : "This match is available to Premium subscribers."}
            </p>
          </div>
          {requiredAccess === "ppv" ? (
            <button
              onClick={buyPpv}
              disabled={payLoading}
              className="rounded-md bg-pitch px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
            >
              {payLoading ? "Redirecting…" : "Buy access"}
            </button>
          ) : (
            <Link
              href="/premium"
              className="rounded-md bg-pitch px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-lime-300"
            >
              Go Premium
            </Link>
          )}
        </div>
      )}

      {/* Mobile tabs */}
      <div className="flex gap-1 rounded-lg border border-edge bg-surface p-1 lg:hidden">
        {(["info", "chat"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setMobileTab(t)}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
              mobileTab === t ? "bg-zinc-800 text-white" : "text-zinc-500"
            }`}
          >
            {t === "info" ? "Match info" : "Chat"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Main column */}
        <div className={`space-y-4 ${mobileTab === "chat" ? "hidden lg:block" : ""} lg:col-span-2`}>
          {/* Source selector */}
          {sources.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {sources.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSource(s)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                    activeSource?.id === s.id
                      ? "border-pitch bg-pitch/10 text-pitch"
                      : "border-edge text-zinc-400 hover:border-zinc-500"
                  }`}
                >
                  {i + 1}. {s.label}
                  {s.quality ? ` · ${s.quality}` : ""}
                  {s.language ? ` · ${s.language}` : ""}
                </button>
              ))}
            </div>
          )}

          {activeSource ? (
            <VideoPlayer source={activeSource} />
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge bg-surface p-6 text-center">
              <p className="text-sm font-medium text-zinc-300">No stream available yet</p>
              <p className="max-w-sm text-xs text-zinc-500">
                Streams are added by admins closer to kickoff. You can still follow
                the match here and in the live chat.
              </p>
            </div>
          )}

          {sources.length === 1 && activeSource?.attribution && (
            <p className="text-xs text-zinc-600">
              Stream provided by {activeSource.attribution}
            </p>
          )}

          {/* Events timeline */}
          <section className="rounded-xl border border-edge bg-surface p-4">
            <h3 className="mb-3 text-sm font-bold">Match events</h3>
            {Array.isArray(m.events) && m.events.length > 0 ? (
              <ul className="space-y-2">
                {[...m.events]
                  .sort((a, b) => b.minute - a.minute)
                  .map((e) => (
                    <li key={e.id} className="flex items-center gap-3 text-sm">
                      <span className="w-8 shrink-0 text-right text-xs font-bold text-zinc-500">
                        {e.minute}&apos;
                      </span>
                      <EventIcon type={e.type} />
                      <span className="text-zinc-300">
                        {e.player ?? e.detail ?? e.type}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">
                Events will appear here once the match is underway and data syncs.
              </p>
            )}
          </section>

          {/* Stats */}
          <MatchStats stats={m.statistics} homeTeam={m.homeTeam} awayTeam={m.awayTeam} />

          <AdSlot placement="match_page" premium={isPremium} />
        </div>

        {/* Chat column */}
        <div className={mobileTab === "info" ? "hidden lg:block" : ""}>
          <ChatRoom fixtureRef={fixtureKey(m)} />
        </div>
      </div>
    </div>
  );
}

function TeamBadge({
  team,
  children,
}: {
  team?: { name: string; logoUrl?: string; shortName?: string };
  children?: React.ReactNode;
}) {
  if (!team) return <div className="flex-1" />;
  return (
    <div className="flex flex-1 flex-col items-center gap-2">
      {team.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={team.logoUrl} alt={team.name} className="h-14 w-14 object-contain" />
      ) : (
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-lg font-bold text-zinc-400">
          {team.name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="text-center text-sm font-semibold">{team.name}</span>
      {children}
    </div>
  );
}

function EventIcon({ type }: { type: string }) {
  const t = type.toLowerCase();
  if (t.includes("goal")) return <span className="text-base">⚽</span>;
  if (t.includes("card")) return <span className="text-base">🟨</span>;
  if (t.includes("subst")) return <span className="text-base">🔄</span>;
  if (t.includes("var")) return <span className="text-base">📺</span>;
  return <span className="text-base">•</span>;
}

function MatchStats({
  stats,
  homeTeam,
  awayTeam,
}: {
  stats: unknown;
  homeTeam?: { name: string };
  awayTeam?: { name: string };
}) {
  // Provider stats arrive as {home:{},away:{}}; DB stats as an array.
  const rows = useMemo(() => {
    if (!stats) return [];
    if (Array.isArray(stats)) {
      const home = stats.filter((s) => s.teamId);
      const byType = new Map<string, { home?: string; away?: string }>();
      for (const s of stats as { teamId: string; statType: string; value: string; period: string }[]) {
        if (s.period !== "full") continue;
        const entry = byType.get(s.statType) ?? {};
        // Heuristic: compare against homeTeam id is unavailable; alternate by index order.
        if (!entry.home) entry.home = s.value;
        else entry.away = s.value;
        byType.set(s.statType, entry);
      }
      void home;
      return [...byType.entries()].map(([type, v]) => ({ type, home: v.home ?? "—", away: v.away ?? "—" }));
    }
    const obj = stats as { home: Record<string, number>; away: Record<string, number> };
    return Object.keys(obj.home ?? {}).map((type) => ({
      type: type.replace(/_/g, " "),
      home: String(obj.home[type] ?? "—"),
      away: String(obj.away?.[type] ?? "—"),
    }));
  }, [stats]);

  if (!rows.length) return null;

  return (
    <section className="rounded-xl border border-edge bg-surface p-4">
      <h3 className="mb-3 text-sm font-bold">Team statistics</h3>
      <div className="space-y-2">
        {rows.slice(0, 10).map((r) => (
          <div key={r.type} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
            <span className="text-right text-zinc-300">{r.home}</span>
            <span className="w-28 truncate text-center text-xs capitalize text-zinc-500">{r.type}</span>
            <span className="text-zinc-300">{r.away}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between border-t border-edge pt-2 text-xs text-zinc-500">
        <span>{homeTeam?.name}</span>
        <span>{awayTeam?.name}</span>
      </div>
    </section>
  );
}
