"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MatchCard } from "@/components/match-card";

export default function LivePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["live"],
    queryFn: api.liveMatches,
    refetchInterval: 30_000,
  });

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
        <h1 className="text-2xl font-bold">Live matches</h1>
        <span className="text-sm text-zinc-500">Updated every 30s</span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border border-edge bg-surface" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-6 text-sm text-red-300">
          Could not load live matches. Make sure the API is running and football
          provider keys are configured.
        </div>
      ) : !data?.length ? (
        <div className="rounded-xl border border-dashed border-edge bg-surface p-10 text-center">
          <p className="font-medium">Nothing live right now</p>
          <p className="mt-1 text-sm text-zinc-500">
            Check <a className="text-pitch hover:underline" href="/fixtures">today&apos;s fixtures</a> for upcoming kickoffs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.map((f) => (
            <MatchCard key={f.ref ?? f.id} fixture={f} />
          ))}
        </div>
      )}
    </div>
  );
}
