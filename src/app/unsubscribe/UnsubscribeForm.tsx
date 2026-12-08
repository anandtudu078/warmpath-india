"use client";

import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";

export function UnsubscribeForm({ token, email }: { token: string; email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function unsubscribe() {
    setState("busy");
    setMessage("");
    try {
      const response = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setState("error");
        setMessage(result?.error ?? "Your opt-out could not be saved. Please try again.");
        return;
      }
      setState("done");
    } catch {
      setState("error");
      setMessage("Your opt-out could not be saved. Check your connection and try again.");
    }
  }

  if (state === "done") {
    return (
      <div role="status" className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-sm text-emerald-950">
        <p className="flex items-center gap-2 font-semibold"><Check size={17} /> You have been unsubscribed.</p>
        <p className="mt-1 text-emerald-900/80">{email} will not receive further outreach from this sender through WarmPath.</p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => void unsubscribe()}
        disabled={state === "busy"}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
      >
        {state === "busy" ? <><LoaderCircle size={16} className="animate-spin" /> Unsubscribing…</> : "Unsubscribe this address"}
      </button>
      {state === "error" && <p role="alert" className="mt-3 text-sm text-rose-800">{message}</p>}
    </div>
  );
}
