"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DeletionRequestForm({ signedIn }: { signedIn: boolean }) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/account/deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, confirm }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) setErr(json.error || "Request failed.");
      else {
        setMsg(json.message || "Request submitted.");
        setReason("");
        setConfirm(false);
      }
    } catch {
      setErr("Network error.");
    } finally {
      setBusy(false);
    }
  };

  if (!signedIn) {
    return (
      <p className="text-sm text-ivory-muted">
        Sign in to submit an automated account & data deletion request from this page.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {msg ? (
        <div className="border border-teal/60 bg-success-bg px-4 py-3 text-sm text-teal-bright">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div className="border border-danger bg-danger-bg px-4 py-3 text-sm text-danger">{err}</div>
      ) : null}
      <label className="block space-y-1">
        <span className="text-xs uppercase tracking-wider text-brass">Reason (Optional)</span>
        <textarea
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full border border-fg/40 bg-night p-3 text-sm text-ivory"
        />
      </label>
      <label className="flex items-start gap-2.5 text-sm cursor-pointer">
        <input
          type="checkbox"
          required
          checked={confirm}
          onChange={(e) => setConfirm(e.target.checked)}
          className="mt-1 accent-lac"
        />
        <span className="text-ivory/85">
          I request deletion/anonymization of my personal contact information and profile data.
        </span>
      </label>
      <Button type="submit" variant="danger" disabled={busy}>
        {busy ? "Submitting…" : "Request Data Deletion"}
      </Button>
    </form>
  );
}
