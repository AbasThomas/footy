"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function PremiumPage() {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config = useQuery({ queryKey: ["payments-config"], queryFn: api.paymentsConfig });
  const subscription = useQuery({
    queryKey: ["subscription", user?.id],
    queryFn: () => api.mySubscription(token!),
    enabled: !!token,
  });
  const transactions = useQuery({
    queryKey: ["transactions", user?.id],
    queryFn: () => api.paymentTransactions(token!),
    enabled: !!token,
  });

  const isPremium =
    subscription.data?.plan === "PREMIUM" &&
    subscription.data?.status === "ACTIVE" &&
    new Date(subscription.data.currentPeriodEnd) > new Date();

  const checkout = async () => {
    if (!token) {
      window.location.href = "/login?next=/premium";
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.initializePayment(token, "PREMIUM");
      window.location.href = res.authorizationUrl;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start checkout");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold">StreamFooty Premium</h1>
        <p className="mt-2 text-zinc-400">
          Premium licensed streams, ad-free viewing, and full match coverage.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <PlanCard
          name="Free"
          price="₦0"
          period="forever"
          features={[
            "Live scores & match info",
            "Public match chat",
            "Selected free streams",
            "Fixtures & standings",
          ]}
          current={!isPremium}
        />
        <PlanCard
          name="Premium"
          price="₦5,000"
          period="/ month"
          features={[
            "All premium licensed streams",
            "Ad-free experience",
            "Exclusive match coverage",
            "Priority stream sources",
            "Personalized notifications",
          ]}
          highlight
          current={isPremium}
          cta={
            !user ? (
              <Link
                href="/login?next=/premium"
                className="block w-full rounded-md bg-pitch py-2.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
              >
                Sign in to upgrade
              </Link>
            ) : isPremium ? (
              <div className="rounded-md border border-pitch/50 bg-pitch/10 py-2.5 text-center text-sm font-semibold text-pitch">
                Active until {new Date(subscription.data!.currentPeriodEnd).toLocaleDateString()}
              </div>
            ) : (
              <button
                onClick={checkout}
                disabled={loading || config.data?.paystack === false}
                className="w-full rounded-md bg-pitch py-2.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300 disabled:opacity-50"
              >
                {loading
                  ? "Redirecting to Paystack…"
                  : config.data?.paystack === false
                    ? "Payments unavailable"
                    : "Upgrade with Paystack"}
              </button>
            )
          }
        />
      </div>

      {config.data?.paystack === false && (
        <p className="text-center text-xs text-zinc-500">
          Online payments aren&apos;t enabled on this deployment yet.
        </p>
      )}
      {error && <p className="text-center text-sm text-red-400">{error}</p>}

      {transactions.data && transactions.data.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-400">
            Payment history
          </h2>
          <ul className="divide-y divide-edge rounded-xl border border-edge">
            {transactions.data.map((t) => (
              <li key={t.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <span className="font-medium">{t.plan}</span>
                  <span className="ml-2 text-xs text-zinc-500">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span>
                    {t.currency} {(t.amount / 100).toLocaleString()}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-bold uppercase ${
                      t.status === "success"
                        ? "bg-pitch/15 text-pitch"
                        : t.status === "failed"
                          ? "bg-red-500/15 text-red-400"
                          : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-center text-xs text-zinc-600">
        Subscriptions grant access only to streams the platform has licensed.
        Secure payments by Paystack.
      </p>
    </div>
  );
}

function PlanCard({
  name,
  price,
  period,
  features,
  highlight,
  current,
  cta,
}: {
  name: string;
  price: string;
  period: string;
  features: string[];
  highlight?: boolean;
  current?: boolean;
  cta?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border p-6 ${
        highlight ? "border-pitch/50 bg-surface" : "border-edge bg-surface/60"
      }`}
    >
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-bold">{name}</h3>
        {current && (
          <span className="rounded-full bg-pitch/15 px-2 py-0.5 text-[10px] font-bold uppercase text-pitch">
            Current
          </span>
        )}
      </div>
      <p className="mb-4 text-2xl font-bold">
        {price} <span className="text-sm font-normal text-zinc-500">{period}</span>
      </p>
      <ul className="mb-6 space-y-2">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-zinc-300">
            <span className="mt-0.5 text-pitch">✓</span> {f}
          </li>
        ))}
      </ul>
      {cta}
    </div>
  );
}
