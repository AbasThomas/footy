import Link from "next/link";
import type { Fixture } from "@/lib/types";
import { StatusBadge, fixtureKey, isLive, kickoffLabel } from "@/lib/format";

function TeamSide({ team, align }: { team?: { name: string; logoUrl?: string; shortName?: string }; align: "left" | "right" }) {
  if (!team) return <div className="flex-1" />;
  return (
    <div className={`flex flex-1 items-center gap-2 ${align === "right" ? "justify-end text-right" : ""}`}>
      {align === "left" && (
        <TeamLogo logoUrl={team.logoUrl} name={team.name} />
      )}
      <span className="truncate text-sm font-medium text-zinc-200">
        {team.shortName ?? team.name}
      </span>
      {align === "right" && (
        <TeamLogo logoUrl={team.logoUrl} name={team.name} />
      )}
    </div>
  );
}

function TeamLogo({ logoUrl, name }: { logoUrl?: string; name: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={name} className="h-6 w-6 shrink-0 object-contain" />;
  }
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function MatchCard({ fixture }: { fixture: Fixture }) {
  const live = isLive(fixture.status);
  const hasScore = fixture.homeScore != null && fixture.awayScore != null;

  return (
    <Link
      href={`/matches/${fixtureKey(fixture)}`}
      className={`group block rounded-xl border bg-surface p-4 transition-colors hover:border-zinc-600 ${
        live ? "border-red-900/60" : "border-edge"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-zinc-500">
          {fixture.competition?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fixture.competition.logoUrl} alt="" className="h-3.5 w-3.5 object-contain" />
          )}
          <span className="truncate">{fixture.competition?.name ?? "Football"}</span>
        </span>
        <StatusBadge status={fixture.status} minute={fixture.minute} />
      </div>

      <div className="flex items-center gap-3">
        <TeamSide team={fixture.homeTeam} align="left" />
        <div className="flex w-16 shrink-0 flex-col items-center">
          {hasScore ? (
            <span className="text-lg font-bold tabular-nums">
              {fixture.homeScore} – {fixture.awayScore}
            </span>
          ) : (
            <span className="text-xs font-medium text-zinc-500">vs</span>
          )}
          <span className="text-[11px] text-zinc-500">{kickoffLabel(fixture.kickoffAt)}</span>
        </div>
        <TeamSide team={fixture.awayTeam} align="right" />
      </div>

      <div className="mt-3">
        <span
          className={`block w-full rounded-md py-1.5 text-center text-xs font-semibold transition-colors ${
            live
              ? "bg-red-600 text-white group-hover:bg-red-500"
              : "bg-zinc-800 text-zinc-300 group-hover:bg-zinc-700"
          }`}
        >
          {live ? "Watch Live" : "Match Centre"}
        </span>
      </div>
    </Link>
  );
}
