"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MatchCard } from "@/components/match-card";
import { fixtureKey } from "@/lib/format";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");

  const results = useQuery({
    queryKey: ["search", submitted],
    queryFn: () => api.search(submitted),
    enabled: submitted.length >= 2,
  });

  // Match discovery: scan a window of fixtures and filter by team/competition name.
  const fixtures = useQuery({
    queryKey: ["search-fixtures"],
    queryFn: async () => {
      const days = [0, 1, 2].map((o) => {
        const d = new Date();
        d.setDate(d.getDate() + o);
        return d.toISOString().slice(0, 10);
      });
      const lists = await Promise.all(days.map((date) => api.fixtures({ date })));
      return lists.flat();
    },
    enabled: submitted.length >= 2,
    staleTime: 60_000,
  });

  const matchingFixtures = useMemo(() => {
    const q = submitted.toLowerCase();
    if (q.length < 2) return [];
    return (fixtures.data ?? []).filter((f) => {
      const hay = `${f.homeTeam?.name ?? ""} ${f.awayTeam?.name ?? ""} ${f.competition?.name ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [fixtures.data, submitted]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">Search</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(q.trim());
        }}
        className="mb-8 flex gap-2"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search teams, competitions, players…"
          className="flex-1 rounded-md border border-edge bg-surface px-4 py-2.5 text-sm focus:border-pitch focus:outline-none"
        />
        <button className="rounded-md bg-pitch px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300">
          Search
        </button>
      </form>

      {submitted.length >= 2 && results.isLoading && (
        <p className="text-sm text-zinc-500">Searching…</p>
      )}

      {matchingFixtures.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">Matches</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matchingFixtures.slice(0, 6).map((f) => (
              <MatchCard key={fixtureKey(f)} fixture={f} />
            ))}
          </div>
        </section>
      )}

      {results.data && (
        <div className="space-y-6">
          {results.data.teams.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">Teams</h2>
              <div className="space-y-2">
                {results.data.teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 rounded-lg border border-edge bg-surface px-4 py-3"
                  >
                    {t.logoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.logoUrl} alt="" className="h-8 w-8 object-contain" />
                    )}
                    <span className="font-medium">{t.name}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {results.data.competitions.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">Competitions</h2>
              <div className="space-y-2">
                {results.data.competitions.map((c) => (
                  <Link
                    key={c.id}
                    href={`/competitions/${c.id}`}
                    className="block rounded-lg border border-edge bg-surface px-4 py-3 font-medium hover:border-zinc-600"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.data.teams.length === 0 &&
            results.data.competitions.length === 0 &&
            matchingFixtures.length === 0 && (
              <p className="text-sm text-zinc-500">No results for &quot;{submitted}&quot;.</p>
            )}
        </div>
      )}
    </div>
  );
}
