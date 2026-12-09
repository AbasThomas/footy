"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuth } from "@/lib/auth";
import type { ChatMessage } from "@/lib/types";
import { api } from "@/lib/api";

const QUICK_REACTIONS = ["🔥", "⚽", "😱", "👏", "💪", "🟥"];

export function ChatRoom({ fixtureRef }: { fixtureRef: string }) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [online, setOnline] = useState(0);
  const [typing, setTyping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:4000";
    const socket = io(`${wsUrl}/chat`, {
      auth: token ? { token } : {},
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => socket.emit("join", fixtureRef));
    socket.on("history", ({ messages: history, state }) => {
      setMessages(history ?? []);
      setLocked(!!state?.locked);
    });
    socket.on("message", (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-199), msg]);
      setTyping(null);
    });
    socket.on("reaction", (r: { emoji: string; username: string }) => {
      setMessages((prev) => [
        ...prev.slice(-199),
        {
          id: `rx-${Date.now()}-${Math.random()}`,
          roomId: "",
          username: r.username,
          body: `reacted ${r.emoji} to the match`,
          createdAt: new Date().toISOString(),
        },
      ]);
    });
    socket.on("count", ({ online: n }: { online: number }) => setOnline(n));
    socket.on("typing", ({ username }: { username: string }) => {
      setTyping(username);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(null), 3000);
    });
    socket.on("error", ({ message }: { message: string }) => setError(message));

    // Fallback history fetch in case WS history is empty.
    api.chatHistory(fixtureRef).then((res) => {
      if (res.messages.length && messages.length === 0) {
        setMessages(res.messages);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixtureRef, token]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  const send = () => {
    const body = input.trim();
    if (!body || !socketRef.current) return;
    socketRef.current.emit("message", { body });
    setInput("");
  };

  const react = (emoji: string) => {
    socketRef.current?.emit("reaction", { emoji });
  };

  const onInput = (v: string) => {
    setInput(v);
    if (v && socketRef.current) socketRef.current.emit("typing");
  };

  return (
    <div className="flex h-[480px] flex-col rounded-xl border border-edge bg-surface lg:h-full">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <h3 className="text-sm font-bold">Match chat</h3>
        <span className="text-xs text-zinc-500">
          {online > 0 ? `${online} online` : ""}
        </span>
      </div>

      {/* Quick reactions */}
      <div className="flex gap-1.5 border-b border-edge px-4 py-2">
        {QUICK_REACTIONS.map((e) => (
          <button
            key={e}
            onClick={() => react(e)}
            className="rounded-md bg-zinc-800/60 px-2 py-1 text-sm hover:bg-zinc-800"
            aria-label={`React ${e}`}
          >
            {e}
          </button>
        ))}
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-zinc-500">
            No messages yet — be the first to talk about the match.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className="text-sm">
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-pitch">{m.username}</span>
              <span className="text-[10px] text-zinc-600">
                {new Date(m.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <p className="text-zinc-300">{m.body}</p>
          </div>
        ))}
        {typing && (
          <p className="text-xs italic text-zinc-500">{typing} is typing…</p>
        )}
      </div>

      {error && (
        <p className="border-t border-edge px-4 py-2 text-xs text-red-400">{error}</p>
      )}

      <div className="border-t border-edge p-3">
        {locked ? (
          <p className="py-2 text-center text-xs text-zinc-500">
            Chat is locked by a moderator.
          </p>
        ) : user ? (
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => onInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Send a message…"
              maxLength={500}
              className="flex-1 rounded-md border border-edge bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:border-pitch focus:outline-none"
            />
            <button
              onClick={send}
              className="rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
            >
              Send
            </button>
          </div>
        ) : (
          <p className="py-1 text-center text-xs text-zinc-500">
            <a href="/login" className="text-pitch hover:underline">Sign in</a> to join the chat as {"{you}"}.
          </p>
        )}
      </div>
    </div>
  );
}
