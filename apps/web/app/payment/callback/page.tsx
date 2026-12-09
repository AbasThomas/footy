"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { token } = useAuth();
  const reference = params.get("reference") ?? params.get("trxref") ?? "";
  const [state, setState] = useState<"verifying" | "success" | "failed">("verifying");
  const [plan, setPlan] = useState<string>("");

  useEffect(() => {
    if (!reference || !token) {
      if (!token) {
        // Paystack may take a moment; wait for persisted auth.
        const t = setTimeout(() => setState("failed"), 3000);
        return () => clearTimeout(t);
      }
      return;
    }
    api
      .verifyPayment(token, reference)
      .then((res) => {
        if (res.status === "success") {
          setPlan(res.plan ?? "");
          setState("success");
        } else {
          setState("failed");
        }
      })
      .catch(() => setState("failed"));
  }, [reference, token]);

  return (
    <div className="mx-auto max-w-md rounded-xl border border-edge bg-surface p-8 text-center">
      {state === "verifying" && (
        <>
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-zinc-700 border-t-pitch" />
          <p className="font-medium">Confirming your payment…</p>
          <p className="mt-1 text-sm text-zinc-500">This usually takes a few seconds.</p>
        </>
      )}
      {state === "success" && (
        <>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-pitch/15 text-2xl text-pitch">
            ✓
          </div>
          <p className="text-xl font-bold">Payment successful</p>
          <p className="mt-1 text-sm text-zinc-400">
            {plan === "PREMIUM"
              ? "Premium is now active on your account."
              : "Your match access has been unlocked."}
          </p>
          <Link
            href="/"
            onClick={() => router.push("/")}
            className="mt-5 inline-block rounded-md bg-pitch px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
          >
            Start watching
          </Link>
        </>
      )}
      {state === "failed" && (
        <>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-2xl text-red-400">
            !
          </div>
          <p className="text-xl font-bold">Payment not confirmed</p>
          <p className="mt-1 text-sm text-zinc-400">
            If you were charged, it will reconcile automatically — check your
            payment history shortly.
          </p>
          <Link
            href="/premium"
            className="mt-5 inline-block rounded-md border border-edge px-5 py-2.5 text-sm font-medium text-zinc-300 hover:border-zinc-500"
          >
            Back to Premium
          </Link>
        </>
      )}
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense>
      <CallbackInner />
    </Suspense>
  );
}
