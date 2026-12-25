"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, RefreshCw, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIST } from "@/lib/utils";
import { safeFetchJson } from "@/components/admin/admin-http";

interface EmailJobRow {
  id: string;
  event_type: string;
  recipient_email: string;
  recipient_name: string;
  subject: string;
  status: string;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  sent_at: string | null;
  bounced_at: string | null;
  created_at: string;
}

export function EmailQueuePanel({
  tournaments,
  canSend,
}: {
  tournaments: Array<{ id: string; label: string }>;
  canSend: boolean;
}) {
  const [jobs, setJobs] = useState<EmailJobRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [resendConfigured, setResendConfigured] = useState(true);

  const [annTournamentId, setAnnTournamentId] = useState("");
  const [annSubject, setAnnSubject] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annScope, setAnnScope] = useState<"approved" | "approved_and_pending" | "all">("approved");
  const [sending, setSending] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    const q = statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
    const res = await safeFetchJson<{ data?: EmailJobRow[]; resendConfigured?: boolean }>(
      `/api/admin/emails${q}`,
    );
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to load email queue." });
      setJobs([]);
    } else {
      setJobs(res.data?.data ?? []);
      setResendConfigured(res.data?.resendConfigured !== false);
    }
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    const q = statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
    void safeFetchJson<{ data?: EmailJobRow[]; resendConfigured?: boolean }>(
      `/api/admin/emails${q}`,
    ).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setNotice({ kind: "err", text: res.error ?? "Failed to load email queue." });
        setJobs([]);
      } else {
        setJobs(res.data?.data ?? []);
        setResendConfigured(res.data?.resendConfigured !== false);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleAction = async (payload: Record<string, unknown>, successText: string) => {
    setNotice(null);
    const res = await safeFetchJson<{ queued?: number; result?: { sent?: number; failed?: number } }>(
      "/api/admin/emails",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Email action failed." });
      return;
    }
    setNotice({ kind: "ok", text: successText });
    await loadJobs();
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTournamentId || !annSubject.trim() || !annMessage.trim()) {
      setNotice({ kind: "err", text: "Choose a tournament, subject, and message." });
      return;
    }
    if (!window.confirm("Queue individual announcement emails to matching players?")) return;
    setSending(true);
    setNotice(null);
    const res = await safeFetchJson<{ queued?: number; recipients?: number }>(
      "/api/admin/emails/announce",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournament_id: annTournamentId,
          subject: annSubject,
          message: annMessage,
          recipient_scope: annScope,
        }),
      },
    );
    setSending(false);
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Could not send announcement." });
      return;
    }
    setNotice({
      kind: "ok",
      text: `Queued ${res.data?.queued ?? 0} individual email(s) for delivery.`,
    });
    setAnnSubject("");
    setAnnMessage("");
    await loadJobs();
  };

  return (
    <div className="space-y-5">
      <div className="border border-brass/50 bg-[#faf6ec] p-4 text-xs text-ivory-muted space-y-1">
        <div className="font-bold uppercase tracking-wider text-brass">
          Email Security Notice (Forwarding Risk)
        </div>
        <p>
          Every email is sent individually (never CC or BCC lists) and never stored with plaintext
          room passwords in the queue. However, <strong>emails containing room passwords can be
          forwarded by recipients</strong>. When releasing high-stakes lobbies, select the{" "}
          <strong>&ldquo;Login to view&rdquo;</strong> delivery mode so players must sign in on My
          Matches.
        </p>
      </div>

      {!resendConfigured ? (
        <div className="border border-danger bg-danger-bg p-3 text-xs text-danger">
          RESEND_API_KEY is not configured. Emails will stay queued until configured.
        </div>
      ) : null}

      {notice ? (
        <div
          className={`border px-4 py-3 text-sm ${
            notice.kind === "ok"
              ? "border-teal/60 bg-success-bg text-teal-bright"
              : "border-danger bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {canSend ? (
        <form onSubmit={(e) => void handleSendAnnouncement(e)} className="panel-ds p-5 space-y-3">
          <div className="flex items-center gap-2 font-display text-base text-ivory">
            <Send className="h-4 w-4 text-brass" /> Send Tournament Announcement Email
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              required
              value={annTournamentId}
              onChange={(e) => setAnnTournamentId(e.target.value)}
              className="input-ds h-10 py-0"
            >
              <option value="">— Select Tournament —</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={annScope}
              onChange={(e) =>
                setAnnScope(e.target.value as "approved" | "approved_and_pending" | "all")
              }
              className="input-ds h-10 py-0"
            >
              <option value="approved">Approved players only</option>
              <option value="approved_and_pending">Approved &amp; pending</option>
              <option value="all">All active (incl. waitlisted)</option>
            </select>
          </div>
          <input
            required
            placeholder="Email subject"
            value={annSubject}
            onChange={(e) => setAnnSubject(e.target.value)}
            className="input-ds"
          />
          <textarea
            required
            rows={3}
            placeholder="Announcement message (plain text — automatically HTML-escaped)"
            value={annMessage}
            onChange={(e) => setAnnMessage(e.target.value)}
            className="input-ds"
          />
          <Button type="submit" variant="brass" size="sm" disabled={sending}>
            {sending ? "Queueing..." : "Queue Individual Emails"}
          </Button>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {["all", "queued", "sent", "failed", "bounced"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer ${
                statusFilter === s
                  ? "border-fg bg-surface-stage text-fg-on-stage"
                  : "border-line-strong bg-surface-elevated text-[#555555]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void loadJobs()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          {canSend ? (
            <>
              <Button
                size="sm"
                variant="teal"
                onClick={() =>
                  void handleAction({ action: "process_queue" }, "Processed due queued emails.")
                }
              >
                <Mail className="h-3.5 w-3.5" /> Process Queue
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() =>
                  void handleAction(
                    { action: "retry_failed" },
                    "Failed emails re-queued for retry.",
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry All Failed
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="h-28 panel-ds animate-pulse" />
      ) : jobs.length === 0 ? (
        <div className="panel-ds p-8 text-center text-sm text-ivory-muted">
          No email logs found for this filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="panel-ds p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1 text-xs min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      job.status === "sent"
                        ? "border-teal bg-success-bg text-teal-bright"
                        : job.status === "failed" || job.status === "bounced"
                          ? "border-danger bg-danger-bg text-danger"
                          : "border-brass bg-[#f0a02c]/25 text-brass"
                    }`}
                  >
                    {job.status}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-ivory-muted">
                    {job.event_type}
                  </span>
                  <span className="font-semibold text-ivory break-all">{job.subject}</span>
                </div>
                <div className="text-ivory-muted break-all">
                  To: {job.recipient_name ? `${job.recipient_name} ` : ""}({job.recipient_email}) ·
                  Attempts: {job.attempts}/{job.max_attempts} · {formatIST(job.created_at)}
                </div>
                {job.last_error ? (
                  <div className="text-[11px] text-danger break-all">Error: {job.last_error}</div>
                ) : null}
              </div>
              {canSend && (job.status === "failed" || job.status === "bounced" || job.status === "queued") ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void handleAction(
                      { action: "resend", job_id: job.id },
                      `Resend triggered for ${job.recipient_email}.`,
                    )
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Resend
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
