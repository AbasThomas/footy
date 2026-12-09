import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "StreamFooty — Live Football Streaming & Community",
  description:
    "Watch live football, follow your teams, join match chats and never miss a kickoff.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteHeader />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          <footer className="mt-16 border-t border-edge py-8 text-center text-xs text-zinc-500">
            StreamFooty — streams are provided by authorized partners only.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
