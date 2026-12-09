import type {
  ChatMessage,
  Fixture,
  MatchDetails,
  StandingRow,
  StreamingSource,
  User,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

function authHeaders(token: string | null): HeadersInit {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const api = {
  fixtures: (params?: {
    date?: string;
    competitionId?: string;
    status?: string;
    live?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params?.date) q.set("date", params.date);
    if (params?.competitionId) q.set("competitionId", params.competitionId);
    if (params?.status) q.set("status", params.status);
    if (params?.live) q.set("live", "true");
    const qs = q.toString();
    return request<Fixture[]>(`/matches${qs ? `?${qs}` : ""}`);
  },

  liveMatches: () => request<Fixture[]>("/matches/live"),

  matchDetails: (id: string) => request<MatchDetails>(`/matches/${id}`),

  matchStreams: (id: string, token?: string | null) =>
    request<StreamingSource[]>(`/streaming/fixtures/${id}/sources`, {
      headers: authHeaders(token ?? null),
    }),

  standings: (competitionId: string) =>
    request<StandingRow[]>(`/football/competitions/${competitionId}/standings`),

  competitions: async () => {
    // Competitions are derived from synced fixtures; fetch a broad fixture
    // window and dedupe client-side.
    const fixtures = await api.fixtures();
    const map = new Map<string, { id: string; name: string; logoUrl?: string }>();
    for (const f of fixtures) {
      const comp = f.competition;
      if (comp?.id && !map.has(comp.id)) {
        map.set(comp.id, { id: comp.id, name: comp.name, logoUrl: comp.logoUrl });
      }
    }
    return [...map.values()];
  },

  search: (q: string) =>
    request<{ teams: { id: string; name: string; logoUrl?: string }[]; competitions: { id: string; name: string }[] }>(
      `/football/search?q=${encodeURIComponent(q)}`,
    ),

  providers: () =>
    request<{ name: string; enabled: boolean; available: boolean | null }[]>(
      "/football/providers",
    ),

  // ── Auth ──────────────────────────────────────────────────────────
  register: (email: string, password: string, username: string) =>
    request<{ accessToken: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, username }),
    }),

  login: (email: string, password: string) =>
    request<{ accessToken: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: (token: string) =>
    request<User & { subscription?: { plan: string; status: string } | null }>(
      "/auth/me",
      { headers: authHeaders(token) },
    ),

  // ── Chat history ─────────────────────────────────────────────────
  chatHistory: (fixtureRef: string) =>
    request<{ roomId: string | null; messages: ChatMessage[] }>(
      `/chat/matches/${fixtureRef}/history`,
    ),

  // ── User ──────────────────────────────────────────────────────────
  myFavourites: (token: string) =>
    request<unknown[]>("/users/me/favourites", { headers: authHeaders(token) }),

  addFavourite: (
    token: string,
    body: {
      teamSlug?: string;
      competitionSlug?: string;
      teamName?: string;
      teamLogo?: string;
      teamCountry?: string;
    },
  ) =>
    request("/users/me/favourites", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(body),
    }),

  removeFavourite: (token: string, id: string) =>
    request(`/users/me/favourites/${id}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  notifications: (token: string, unreadOnly = false) =>
    request<{ id: string; type: string; title: string; body?: string | null; read: boolean; createdAt: string }[]>(
      `/users/me/notifications${unreadOnly ? "?unread=true" : ""}`,
      { headers: authHeaders(token) },
    ),

  markNotificationRead: (token: string, id: string) =>
    request(`/users/me/notifications/${id}/read`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  markAllNotificationsRead: (token: string) =>
    request("/users/me/notifications/read-all", {
      method: "POST",
      headers: authHeaders(token),
    }),

  // ── Payments & subscriptions ──────────────────────────────────────
  paymentsConfig: () =>
    request<{ paystack: boolean }>("/payments/config"),

  initializePayment: (token: string, plan: "PREMIUM" | "PPV", fixtureRef?: string) =>
    request<{ authorizationUrl: string; reference: string }>("/payments/initialize", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ plan, fixtureRef }),
    }),

  verifyPayment: (token: string, reference: string) =>
    request<{ status: string; plan?: string }>(`/payments/verify/${reference}`, {
      headers: authHeaders(token),
    }),

  mySubscription: (token: string) =>
    request<{
      plan: string;
      status: string;
      currentPeriodEnd: string;
    } | null>("/subscriptions/me", { headers: authHeaders(token) }),

  paymentTransactions: (token: string) =>
    request<
      { id: string; plan: string; amount: number; currency: string; status: string; createdAt: string }[]
    >("/payments/transactions", { headers: authHeaders(token) }),

  // ── Ads ───────────────────────────────────────────────────────────
  ads: (placement: string) =>
    request<
      { id: string; name: string; imageUrl?: string | null; targetUrl?: string | null; provider?: string | null }[]
    >(`/ads?placement=${encodeURIComponent(placement)}`),

  recordWatch: (token: string, fixtureId: string) =>
    request(`/users/me/history/${fixtureId}`, {
      method: "POST",
      headers: authHeaders(token),
    }),
};
