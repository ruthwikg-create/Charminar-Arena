"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, Database, RefreshCw, ShieldAlert } from "lucide-react";
import type { SchemaStatusReport } from "@/lib/schema-check";
import { Button } from "@/components/ui/button";
import { safeFetchJson } from "@/components/admin/admin-http";

export function DatabaseSetupPanel({
  status,
  isSuperAdmin,
  onRecheck,
  checking,
}: {
  status: SchemaStatusReport | null;
  isSuperAdmin: boolean;
  onRecheck: () => Promise<void>;
  checking: boolean;
}) {
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyErr, setCopyErr] = useState("");

  const missingColCount = Object.values(status?.missingColumns ?? {}).reduce(
    (sum, cols) => sum + cols.length,
    0,
  );

  const handleCopySql = async () => {
    setCopying(true);
    setCopyErr("");
    setCopied(false);
    try {
      const res = await safeFetchJson<{ sql?: string | null }>(
        "/api/admin/schema-status?include_sql=1",
      );
      if (!res.ok || !res.data?.sql) {
        setCopyErr(
          res.error ??
            "Could not load ALL_IN_ONE_SETUP.sql. Open supabase/migrations/ALL_IN_ONE_SETUP.sql from your project folder and paste it into Supabase SQL Editor.",
        );
        return;
      }
      await navigator.clipboard.writeText(res.data.sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 4000);
    } catch {
      setCopyErr("Clipboard blocked. Open supabase/migrations/ALL_IN_ONE_SETUP.sql in your editor and copy it manually.");
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="panel-ds p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-[2px] border grid place-items-center shrink-0 ${
                status?.ready
                  ? "border-success bg-success-bg text-success"
                  : "border-warning bg-warning-bg text-brand-strong"
              }`}
            >
              {status?.ready ? <CheckCircle2 className="h-5 w-5" /> : <Database className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-xl uppercase text-fg">
                {status?.ready
                  ? "Database Ready — Permanent Saves Active"
                  : !status?.configured
                    ? "Supabase Not Connected"
                    : "One-Time Database Setup Required"}
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                {status?.ready
                  ? "All required portal tables, RBAC switches, soft deletes, room encryption, and email queue columns are installed."
                  : !status?.configured
                    ? "Add Supabase keys in .env.local to connect permanent storage."
                    : `${status?.missingTables.length ?? 0} missing table(s) and ${missingColCount} missing column(s) detected. Running the one-time SQL script fixes every SQL save error permanently.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={checking}
              onClick={() => void onRecheck()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
              {checking ? "Checking..." : "Recheck"}
            </Button>
            {isSuperAdmin && status?.configured && !status.ready ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={copying}
                onClick={() => void handleCopySql()}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied SQL!" : copying ? "Loading..." : "Copy All-in-One SQL"}
              </Button>
            ) : null}
          </div>
        </div>

        {copyErr ? (
          <div className="border border-danger bg-danger-bg px-4 py-3 text-xs text-danger">
            {copyErr}
          </div>
        ) : null}

        {status?.configured && !status.ready ? (
          <>
            <ol className="grid gap-2 text-xs text-fg-secondary bg-surface-elevated border border-line p-4 list-decimal list-inside">
              <li>
                Click <strong className="text-fg">Copy All-in-One SQL</strong> above (safe, idempotent
                file: <code className="font-mono text-brand-strong">supabase/migrations/ALL_IN_ONE_SETUP.sql</code>).
              </li>
              <li>Open your Supabase Dashboard → <strong className="text-fg">SQL Editor</strong> → <strong className="text-fg">New query</strong>.</li>
              <li>Paste the SQL and click <strong className="text-fg">Run</strong>. It never drops tables or deletes existing data.</li>
              <li>Come back here and click <strong className="text-fg">Recheck</strong>. Every Admin tab will save permanently with zero SQL errors!</li>
            </ol>

            <div className="grid gap-4 md:grid-cols-2">
              {status.missingTables.length > 0 ? (
                <div className="border border-line bg-surface-elevated p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-display uppercase text-danger">
                    <ShieldAlert className="h-3.5 w-3.5" /> Missing Tables ({status.missingTables.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {status.missingTables.map((t) => (
                      <span
                        key={t}
                        className="border border-danger/40 bg-danger-bg px-2 py-0.5 font-mono text-[11px] text-danger rounded-[2px]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {Object.keys(status.missingColumns).length > 0 ? (
                <div className="border border-line bg-surface-elevated p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-display uppercase text-brand-strong">
                    <ShieldAlert className="h-3.5 w-3.5" /> Missing Columns ({missingColCount})
                  </div>
                  <div className="space-y-2 text-[11px]">
                    {Object.entries(status.missingColumns).map(([tbl, cols]) => (
                      <div key={tbl}>
                        <span className="font-mono font-bold text-fg">{tbl}:</span>{" "}
                        <span className="font-mono text-fg-muted">{cols.join(", ")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
