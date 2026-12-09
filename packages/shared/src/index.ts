// Canonical football domain types shared between web and api.
// Provider-specific payloads are normalized into these shapes.

export type MatchStatus =
  | "scheduled"
  | "live"
  | "halftime"
  | "finished"
  | "postponed"
  | "cancelled";

export interface Team {
  id: string;
  name: string;
  shortName?: string;
  logoUrl?: string;
  country?: string;
  externalIds?: Record<string, string>;
}

export interface Competition {
  id: string;
  name: string;
  country?: string;
  logoUrl?: string;
  type?: "league" | "cup" | "continental";
  externalIds?: Record<string, string>;
}

export interface Fixture {
  id: string;
  competition: Competition;
  homeTeam: Team;
  awayTeam: Team;
  kickoffAt: string; // ISO 8601
  status: MatchStatus;
  homeScore?: number;
  awayScore?: number;
  minute?: number;
  venue?: string;
  externalIds?: Record<string, string>;
}

export interface MatchEvent {
  id: string;
  type: "goal" | "card" | "substitution" | "var" | "other";
  minute: number;
  teamId?: string;
  playerName?: string;
  detail?: string;
}

export interface MatchDetails extends Fixture {
  events: MatchEvent[];
  statistics?: { home: Record<string, number>; away: Record<string, number> };
  lineups?: unknown;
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

export type StreamType = "hls" | "dash" | "embed" | "external";
export type StreamAccess = "free" | "premium" | "ppv";

export interface StreamingSource {
  id: string;
  provider: string;
  label: string;
  type: StreamType;
  url: string;
  language?: string;
  quality?: string;
  region?: string;
  priority: number;
  status: "active" | "disabled" | "untested" | "failing";
  access: StreamAccess;
  attribution?: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  userId?: string;
  username: string;
  avatarUrl?: string;
  body: string;
  createdAt: string;
  replyToId?: string;
}

export interface ApiResponse<T> {
  data: T;
  meta?: { page?: number; total?: number; provider?: string };
}

// ── Provider abstraction ──────────────────────────────────────────────

export interface FixtureFilters {
  date?: string; // YYYY-MM-DD
  competitionId?: string;
  teamId?: string;
  status?: MatchStatus;
  live?: boolean;
}

export interface FootballDataProvider {
  readonly name: string;
  readonly enabled: boolean;
  isAvailable(): Promise<boolean>;
  getFixtures(filters: FixtureFilters): Promise<Fixture[]>;
  getLiveMatches(): Promise<Fixture[]>;
  getMatchDetails(matchId: string): Promise<MatchDetails | null>;
  getStandings(competitionId: string): Promise<StandingRow[]>;
  getTeams(competitionId: string): Promise<Team[]>;
  search(query: string): Promise<{ teams: Team[]; competitions: Competition[] }>;
}
