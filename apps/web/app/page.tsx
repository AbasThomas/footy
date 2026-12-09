"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MatchCard } from "@/components/match-card";
import { AdSlot } from "@/components/ad-slot";
import { isLive } from "@/lib/format";

export default function HomePage() {
  const live = useQuery({ queryKey: ["live"], queryFn: api.liveMatches, refetchInterval: 30_000 });
  const today = useQuery({
    queryKey: ["fixtures", "today"],
    queryFn: () => api.fixtures({ date: new Date().toISOString().slice(0, 10) }),
    refetchInterval: 60_000,
  });
  const comps = useQuery({ queryKey: ["competitions"], queryFn: api.competitions });

  const liveMatches = (live.data ?? []).filter((f) => isLive(f.status));
  const upcoming = (today.data ?? []).filter((f) => !isLive(f.status) && String(f.status).toLowerCase() !== "finished");
  const finished = (today.data ?? []).filter((f) => String(f.status).toLowerCase() === "finished");

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-edge bg-gradient-to-br from-zinc-900 to-zinc-950 p-8">
        <div className="max-w-xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-pitch">
            Live football, all in one place
          </p>
          <h1 className="text-3xl font-bold leading-tight md:text-4xl">
            Never miss a kickoff. Watch, chat, and follow the game.
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Live streams from authorized partners, real-time match chat, fixtures,
            standings and stats — for every competition you care about.
          </p>
          <div className="mt-5 flex gap-3">
            <Link
              href="/live"
              className="rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
            >
              Watch live now
            </Link>
            <Link
              href="/fixtures"
              className="rounded-md border border-edge px-4 py-2 text-sm font-medium text-zinc-300 hover:border-zinc-500"
            >
              Today&apos;s fixtures
            </Link>
          </div>
        </div>
      </section>

      <AdSlot placement="home_hero" />

      {/* Live now */}
      <section>
        <SectionHeader title="Live now" href="/live" count={liveMatches.length} accent />
        {live.isLoading ? (
          <GridSkeleton />
        ) : liveMatches.length === 0 ? (
          <EmptyState
            title="No live matches right now"
            body="Live matches will appear here as soon as they kick off. Check today's fixtures to see what's coming up."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {liveMatches.map((f) => (
              <MatchCard key={f.ref ?? f.id} fixture={f} />
            ))}
          </div>
        )}
      </section>

      {/* Competitions */}
      <section>
        <SectionHeader title="Competitions" href="/competitions" />
        <div className="flex gap-3 overflow-x-auto pb-2">
          {(comps.data ?? []).slice(0, 12).map((c) => (
            <Link
              key={c.id}
              href={`/competitions/${c.id}`}
              className="flex shrink-0 items-center gap-2 rounded-full border border-edge bg-surface px-4 py-2 text-sm text-zinc-300 hover:border-zinc-500"
            >
              {c.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logoUrl} alt="" className="h-4 w-4 object-contain" />
              )}
              {c.name}
            </Link>
          ))}
          {(comps.data ?? []).length === 0 && !comps.isLoading && (
            <p className="text-sm text-zinc-500">
              Competitions appear after matches are synced. An admin can trigger a sync via{" "}
              <code className="text-zinc-400">POST /api/matches/sync</code>.
            </p>
          )}
        </div>
      </section>

      {/* Upcoming today */}
      <section>
        <SectionHeader title="Today's matches" href="/fixtures" count={upcoming.length} />
        {today.isLoading ? (
          <GridSkeleton />
        ) : upcoming.length === 0 ? (
          <EmptyState title="No upcoming matches today" body="Check the fixtures page for other dates." />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {upcoming.slice(0, 8).map((f) => (
              <MatchCard key={f.ref ?? f.id} fixture={f} />
            ))}
          </div>
        )}
      </section>

      {/* Results */}
      {finished.length > 0 && (
        <section>
          <SectionHeader title="Full time" count={finished.length} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {finished.slice(0, 8).map((f) => (
              <MatchCard key={f.ref ?? f.id} fixture={f} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({
  title,
  href,
  count,
  accent,
}: {
  title: string;
  href?: string;
  count?: number;
  accent?: boolean;
}) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        {accent && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
        {title}
        {count != null && count > 0 && (
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-400">
            {count}
          </span>
        )}
      </h2>
      {href && (
        <Link href={href} className="text-xs font-medium text-pitch hover:underline">
          View all →
        </Link>
      )}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-xl border border-edge bg-surface" />
      ))}
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-edge bg-surface p-8 text-center">
      <p className="font-medium text-zinc-300">{title}</p>
      <p className="mt-1 text-sm text-zinc-500">{body}</p>
    </div>
  );
}
