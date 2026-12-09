"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function NotificationsPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", "all", user?.id],
    queryFn: () => api.notifications(token!),
    enabled: !!token,
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-edge bg-surface p-8 text-center">
        <p className="font-medium">Sign in to see notifications</p>
        <a href="/login" className="mt-3 inline-block text-sm text-pitch hover:underline">
          Sign in
        </a>
      </div>
    );
  }

  const markAll = async () => {
    if (!token || busy) return;
    setBusy(true);
    await api.markAllNotificationsRead(token).catch(() => {});
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    setBusy(false);
  };

  const markOne = async (id: string) => {
    if (!token) return;
    await api.markNotificationRead(token, id).catch(() => {});
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {(data ?? []).some((n) => !n.read) && (
          <button
            onClick={markAll}
            disabled={busy}
            className="text-xs font-medium text-pitch hover:underline disabled:opacity-50"
          >
            Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border border-edge bg-surface" />
          ))}
        </div>
      ) : !data?.length ? (
        <div className="rounded-xl border border-dashed border-edge bg-surface p-10 text-center">
          <p className="font-medium">No notifications yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Kickoffs, goals and results for your favourite teams will show up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => !n.read && markOne(n.id)}
                className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors ${
                  n.read
                    ? "border-edge bg-surface/60"
                    : "border-pitch/30 bg-pitch/5"
                }`}
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-zinc-700" : "bg-pitch"}`}
                />
                <span>
                  <span className="block text-sm font-medium">{n.title}</span>
                  {n.body && <span className="mt-0.5 block text-sm text-zinc-400">{n.body}</span>}
                  <span className="mt-1 block text-xs text-zinc-600">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
