"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MatchCard } from "@/components/match-card";

export default function CompetitionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const standings = useQuery({
    queryKey: ["standings", id],
    queryFn: () => api.standings(id),
  });

  const fixtures = useQuery({
    queryKey: ["fixtures", "comp", id],
    queryFn: () => api.fixtures({ competitionId: id }),
  });

  const name = fixtures.data?.[0]?.competition?.name ?? "Competition";

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{name}</h1>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">Table</h2>
        {standings.isLoading ? (
          <div className="h-64 animate-pulse rounded-xl border border-edge bg-surface" />
        ) : standings.data?.length ? (
          <div className="overflow-x-auto rounded-xl border border-edge">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-edge bg-surface text-left text-xs uppercase text-zinc-500">
                  <th className="px-4 py-2">#</th>
                  <th className="px-4 py-2">Team</th>
                  <th className="px-4 py-2 text-center">P</th>
                  <th className="px-4 py-2 text-center">W</th>
                  <th className="px-4 py-2 text-center">D</th>
                  <th className="px-4 py-2 text-center">L</th>
                  <th className="px-4 py-2 text-center">GD</th>
                  <th className="px-4 py-2 text-center font-bold">Pts</th>
                </tr>
              </thead>
              <tbody>
                {standings.data.map((r) => (
                  <tr key={r.team.id} className="border-b border-edge/50 last:border-0 hover:bg-surface/60">
                    <td className="px-4 py-2 text-zinc-500">{r.position}</td>
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2">
                        {r.team.logoUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.team.logoUrl} alt="" className="h-5 w-5 object-contain" />
                        )}
                        {r.team.name}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">{r.played}</td>
                    <td className="px-4 py-2 text-center">{r.won}</td>
                    <td className="px-4 py-2 text-center">{r.drawn}</td>
                    <td className="px-4 py-2 text-center">{r.lost}</td>
                    <td className="px-4 py-2 text-center">{r.goalDifference}</td>
                    <td className="px-4 py-2 text-center font-bold">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Standings are not available for this competition yet.</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">Fixtures</h2>
        {fixtures.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-xl border border-edge bg-surface" />
            ))}
          </div>
        ) : fixtures.data?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fixtures.data.map((f) => (
              <MatchCard key={f.ref ?? f.id} fixture={f} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">No fixtures found for this competition.</p>
        )}
      </section>
    </div>
  );
}
