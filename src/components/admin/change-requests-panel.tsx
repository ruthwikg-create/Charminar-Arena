"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIST } from "@/lib/utils";
import { safeFetchJson } from "@/components/admin/admin-http";
import { broadcastSiteUpdate } from "@/components/providers/live-refresh";

interface ChangeRequestItem {
  id: string;
  subject: string;
  status: string;
  created_at: string;
  player_name: string;
  player_handle: string;
  player_id: string | null;
  field: string;
  field_label: string;
  current_value: string;
  requested_value: string;
  reason: string;
}

const AUTO_APPLY_FIELDS = new Set(["display_name", "handle", "in_game_id", "in_game_name"]);

export function ChangeRequestsPanel({
  supabaseEnabled,
  canEdit,
  onOpenPlayers,
}: {
  supabaseEnabled: boolean;
  canEdit: boolean;
  onOpenPlayers: () => void;
}) {
  const [items, setItems] = useState<ChangeRequestItem[]>([]);
  const [loading, setLoading] = useState(supabaseEnabled);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!supabaseEnabled) return;
    setLoading(true);
    const res = await safeFetchJson<{ data?: ChangeRequestItem[] }>("/api/admin/change-requests");
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to load change requests." });
      setItems([]);
    } else {
      setItems(res.data?.data ?? []);
    }
    setLoading(false);
  }, [supabaseEnabled]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    void safeFetchJson<{ data?: ChangeRequestItem[] }>("/api/admin/change-requests").then((res) => {
      if (!active) return;
      if (!res.ok) {
        setNotice({ kind: "err", text: res.error ?? "Failed to load change requests." });
        setItems([]);
      } else {
        setItems(res.data?.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [supabaseEnabled]);

  const handleAction = async (item: ChangeRequestItem, action: "approve" | "reject") => {
    setBusyId(item.id);
    setNotice(null);
    const res = await safeFetchJson<{ ok?: boolean; applied?: boolean }>("/api/admin/change-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, action }),
    });
    setBusyId(null);
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Action failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({
      kind: "ok",
      text:
        action === "reject"
          ? `Rejected request from ${item.player_name}.`
          : res.data?.applied
            ? `Approved & applied ${item.field_label} → "${item.requested_value}" live!`
            : `Marked request from ${item.player_name} complete.`,
    });
    await load();
  };

  const visible = items.filter((it) => (filter === "pending" ? it.status === "new" : true));
  const pendingCount = items.filter((it) => it.status === "new").length;

  return (
    <div className="space-y-4">
      <div className="panel-ds flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-display text-lg uppercase text-fg">
            Player Change Requests{" "}
            <span className="ml-2 border border-brand/70 bg-brand-tint px-2 py-0.5 text-[11px] font-bold text-brand-strong tabular-nums">
              {pendingCount} Pending
            </span>
          </h2>
          <p className="mt-1 text-xs text-fg-muted">
            Players can change their name, @handle, and In-Game ID once on their own. Further edits and important changes arrive here for Admin approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("pending")}
            className={`h-8 cursor-pointer border px-3 text-[11px] font-bold uppercase ${
              filter === "pending"
                ? "border-brand bg-brand text-brand-ink"
                : "border-line bg-surface-elevated text-fg-secondary"
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`h-8 cursor-pointer border px-3 text-[11px] font-bold uppercase ${
              filter === "all"
                ? "border-brand bg-brand text-brand-ink"
                : "border-line bg-surface-elevated text-fg-secondary"
            }`}
          >
            All ({items.length})
          </button>
          <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {notice ? (
        <div
          className={`border px-4 py-2.5 text-xs ${
            notice.kind === "ok"
              ? "border-success/50 bg-success-bg text-success"
              : "border-danger/60 bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {loading ? (
        <div className="h-24 animate-pulse border border-line bg-surface-card" />
      ) : visible.length === 0 ? (
        <div className="border border-dashed border-line bg-surface-card p-10 text-center text-sm text-fg-muted">
          {filter === "pending" ? "No pending change requests." : "No change requests yet."}
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.map((item) => {
            const isPending = item.status === "new";
            const autoApply = AUTO_APPLY_FIELDS.has(item.field);
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 border border-line bg-surface-card p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-fg">
                      {item.player_name}
                    </span>
                    {item.player_handle ? (
                      <span className="font-mono text-[11px] text-brass">
                        @{item.player_handle}
                      </span>
                    ) : null}
                    <span className="border border-brand/60 bg-brand-tint px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand-strong">
                      {item.field_label}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        item.status === "new"
                          ? "border-warning/60 bg-warning-bg text-warning"
                          : item.status === "replied"
                            ? "border-success/50 bg-success-bg text-success"
                            : "border-danger/50 bg-danger-bg text-danger"
                      }`}
                    >
                      {item.status === "new"
                        ? "Pending"
                        : item.status === "replied"
                          ? "Approved"
                          : "Rejected"}
                    </span>
                  </div>

                  <div className="font-mono text-[11px] text-fg-secondary break-all">
                    {item.current_value ? (
                      <>
                        <span>{item.current_value}</span>
                        <span className="mx-2 text-brass">→</span>
                      </>
                    ) : null}
                    <strong className="text-fg">{item.requested_value}</strong>
                  </div>

                  <p className="text-fg-muted">Reason: {item.reason}</p>
                  <div className="font-mono text-[10px] text-fg-muted">
                    {formatIST(item.created_at)}
                  </div>
                </div>

                {isPending && canEdit ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {!autoApply ? (
                      <Button size="sm" variant="outline" onClick={onOpenPlayers}>
                        Open Players
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="teal"
                      disabled={busyId === item.id}
                      onClick={() => void handleAction(item, "approve")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {autoApply ? "Approve & Apply" : "Mark Done"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === item.id}
                      onClick={() => void handleAction(item, "reject")}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
