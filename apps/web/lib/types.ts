export type MatchStatus =
  | "scheduled"
  | "live"
  | "halftime"
  | "finished"
  | "postponed"
  | "cancelled"
  | "SCHEDULED"
  | "LIVE"
  | "HALFTIME"
  | "FINISHED"
  | "POSTPONED"
  | "CANCELLED";

export interface Team {
  id: string;
  name: string;
  slug?: string;
  shortName?: string;
  logoUrl?: string;
  country?: string;
}

export interface Competition {
  id: string;
  name: string;
  slug?: string;
  logoUrl?: string;
  country?: string;
}

export interface Fixture {
  id: string;
  ref?: string | null;
  competition: Competition;
  homeTeam: Team;
  awayTeam: Team;
  kickoffAt: string;
  status: MatchStatus;
  homeScore?: number | null;
  awayScore?: number | null;
  minute?: number | null;
  venue?: string | null;
  access?: string; // free | premium | ppv (DB fixtures)
  streams?: StreamingSource[];
  // DB-shaped relations
  home_team?: Team;
  away_team?: Team;
  competition_rel?: Competition;
  homeTeamRel?: Team;
  awayTeamRel?: Team;
}

export interface MatchEvent {
  id: string;
  type: string;
  minute: number;
  teamId?: string | null;
  player?: string | null;
  detail?: string | null;
}

export interface MatchStatistic {
  id: string;
  teamId: string;
  statType: string;
  value: string;
  period: string;
}

export interface MatchDetails extends Fixture {
  events?: MatchEvent[];
  statistics?: MatchStatistic[] | { home: Record<string, number>; away: Record<string, number> };
  chatRoom?: { id: string; locked: boolean; slowModeSeconds: number } | null;
}

export interface StandingRow {
  position: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export interface StreamingSource {
  id: string;
  label: string;
  type: "HLS" | "DASH" | "EMBED" | "EXTERNAL";
  url: string;
  language?: string | null;
  quality?: string | null;
  region?: string | null;
  priority: number;
  access: "FREE" | "PREMIUM" | "PPV";
  attribution?: string | null;
  status?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  username: string;
  avatarUrl?: string | null;
  body: string;
  createdAt: string;
  replyToId?: string | null;
  deleted?: boolean;
}

export interface User {
  id: string;
  email: string;
  username?: string | null;
  role: string;
  avatarUrl?: string | null;
}
