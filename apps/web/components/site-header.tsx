"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Live" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/competitions", label: "Competitions" },
  { href: "/search", label: "Search" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { token, user, clear } = useAuth();

  const unread = useQuery({
    queryKey: ["notifications", "unread-count", user?.id],
    queryFn: () => api.notifications(token!, true),
    enabled: !!token,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const unreadCount = unread.data?.length ?? 0;

  return (
    <header className="sticky top-0 z-50 border-b border-edge bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="inline-block h-6 w-6 rounded bg-pitch" />
          <span>
            Stream<span className="text-pitch">Footy</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user && (
            <Link
              href="/notifications"
              className="relative rounded-md p-1.5 text-zinc-400 hover:text-white"
              aria-label="Notifications"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          )}
          {user ? (
            <>
              <Link
                href="/premium"
                className="rounded-md bg-pitch/15 px-2.5 py-1 text-xs font-semibold text-pitch hover:bg-pitch/25"
              >
                Premium
              </Link>
              <Link
                href="/profile"
                className="text-sm text-zinc-300 hover:text-white"
              >
                {user.username ?? user.email}
              </Link>
              <button
                onClick={clear}
                className="rounded-md border border-edge px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm text-zinc-300 hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-pitch px-3 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
              >
                Join free
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="flex gap-1 overflow-x-auto border-t border-edge px-4 py-2 md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap rounded-md px-3 py-1 text-xs text-zinc-400"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
