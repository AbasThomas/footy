"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function CompetitionsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["competitions"], queryFn: api.competitions });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Competitions</h1>
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-edge bg-surface" />
          ))}
        </div>
      ) : !data?.length ? (
        <div className="rounded-xl border border-dashed border-edge bg-surface p-10 text-center">
          <p className="font-medium">No competitions yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Competitions appear once matches are synced from football data providers.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((c) => (
            <Link
              key={c.id}
              href={`/competitions/${c.id}`}
              className="flex items-center gap-3 rounded-xl border border-edge bg-surface p-4 transition-colors hover:border-zinc-600"
            >
              {c.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logoUrl} alt="" className="h-10 w-10 object-contain" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-zinc-400">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="truncate text-sm font-medium">{c.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
