"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Renders an advertisement for a placement. Collapses to nothing when no
 * active ad exists or the user is Premium (ad-free tier).
 */
export function AdSlot({ placement, premium }: { placement: string; premium?: boolean }) {
  const { token, user } = useAuth();

  const subscription = useQuery({
    queryKey: ["subscription", user?.id],
    queryFn: () => api.mySubscription(token!),
    enabled: !!token && premium === undefined,
    staleTime: 300_000,
  });

  const isPremium =
    premium ??
    (subscription.data?.plan === "PREMIUM" &&
      subscription.data?.status === "ACTIVE" &&
      new Date(subscription.data.currentPeriodEnd) > new Date());

  const { data } = useQuery({
    queryKey: ["ads", placement],
    queryFn: () => api.ads(placement),
    staleTime: 300_000,
    enabled: !isPremium,
  });

  if (isPremium || !data?.length) return null;
  const ad = data[0];

  const inner = (
    <div className="relative overflow-hidden rounded-xl border border-edge bg-surface">
      {ad.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.imageUrl} alt={ad.name} className="h-32 w-full object-cover" />
      )}
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-sm font-medium">{ad.name}</p>
          {ad.provider && <p className="text-xs text-zinc-500">{ad.provider}</p>}
        </div>
        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase text-zinc-500">Ad</span>
      </div>
    </div>
  );

  if (ad.targetUrl) {
    return (
      <a href={ad.targetUrl} target="_blank" rel="noopener noreferrer sponsored">
        {inner}
      </a>
    );
  }
  return inner;
}
