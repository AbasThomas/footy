import type { Fixture, MatchStatus } from "@/lib/types";

export function normalizeStatus(s: MatchStatus | string): string {
  return String(s).toLowerCase();
}

export function isLive(s: MatchStatus | string): boolean {
  const v = normalizeStatus(s);
  return v === "live" || v === "halftime" || v === "LIVE" || v === "HALFTIME";
}

export function StatusBadge({ status, minute }: { status: MatchStatus | string; minute?: number | null }) {
  const v = normalizeStatus(status);
  if (v === "live" || v === "LIVE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
        Live{minute ? ` ${minute}'` : ""}
      </span>
    );
  }
  if (v === "halftime" || v === "HALFTIME") {
    return <span className="rounded bg-amber-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">HT</span>;
  }
  if (v === "finished" || v === "FINISHED") {
    return <span className="rounded bg-zinc-700 px-2 py-0.5 text-[11px] font-bold uppercase text-zinc-300">FT</span>;
  }
  if (v === "postponed" || v === "POSTPONED") {
    return <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-bold uppercase text-zinc-400">Postponed</span>;
  }
  return (
    <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-bold uppercase text-zinc-400">
      Upcoming
    </span>
  );
}

export function kickoffLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return `Today · ${time}`;
  if (isTomorrow) return `Tomorrow · ${time}`;
  return `${d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} · ${time}`;
}

export function fixtureKey(f: Fixture): string {
  return f.ref ?? f.id;
}

export function scoreOf(f: Fixture): { home?: number | null; away?: number | null } {
  return { home: f.homeScore, away: f.awayScore };
}
