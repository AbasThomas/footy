"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MatchCard } from "@/components/match-card";
import { isLive } from "@/lib/format";

function dateStr(offsetDays: number) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export default function FixturesPage() {
  const [offset, setOffset] = useState(0);
  const [competitionId, setCompetitionId] = useState<string>("");
  const date = dateStr(offset);

  const fixtures = useQuery({
    queryKey: ["fixtures", date, competitionId],
    queryFn: () => api.fixtures({ date, competitionId: competitionId || undefined }),
    refetchInterval: 60_000,
  });

  const competitions = useQuery({ queryKey: ["competitions"], queryFn: api.competitions });

  const grouped = useMemo(() => {
    const list = fixtures.data ?? [];
    const live = list.filter((f) => isLive(f.status));
    const rest = list.filter((f) => !isLive(f.status));
    return { live, rest };
  }, [fixtures.data]);

  const dayLabel =
    offset === 0
      ? "Today"
      : offset === 1
        ? "Tomorrow"
        : offset === -1
          ? "Yesterday"
          : new Date(`${date}T00:00:00`).toLocaleDateString([], {
              weekday: "long",
              day: "numeric",
              month: "long",
            });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Fixtures</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setOffset((o) => o - 1)}
            className="rounded-md border border-edge px-3 py-1.5 text-sm text-zinc-300 hover:border-zinc-500"
          >
            ← Prev
          </button>
          <span className="min-w-28 text-center text-sm font-medium">{dayLabel}</span>
          <button
            onClick={() => setOffset((o) => o + 1)}
            className="rounded-md border border-edge px-3 py-1.5 text-sm text-zinc-300 hover:border-zinc-500"
          >
            Next →
          </button>
        </div>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setCompetitionId("")}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
            !competitionId ? "border-pitch bg-pitch/10 text-pitch" : "border-edge text-zinc-400"
          }`}
        >
          All competitions
        </button>
        {(competitions.data ?? []).map((c) => (
          <button
            key={c.id}
            onClick={() => setCompetitionId(c.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
              competitionId === c.id ? "border-pitch bg-pitch/10 text-pitch" : "border-edge text-zinc-400"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {fixtures.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border border-edge bg-surface" />
          ))}
        </div>
      ) : !fixtures.data?.length ? (
        <div className="rounded-xl border border-dashed border-edge bg-surface p-10 text-center">
          <p className="font-medium">No fixtures found</p>
          <p className="mt-1 text-sm text-zinc-500">
            Try another date, or check that football API keys are configured and matches have been synced.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.live.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-red-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> Live
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {grouped.live.map((f) => (
                  <MatchCard key={f.ref ?? f.id} fixture={f} />
                ))}
              </div>
            </section>
          )}
          <section>
            {grouped.live.length > 0 && (
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">
                {offset <= 0 ? "Results" : "Upcoming"}
              </h2>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {grouped.rest.map((f) => (
                <MatchCard key={f.ref ?? f.id} fixture={f} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
