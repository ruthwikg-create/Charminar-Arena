import { Resend } from "resend";
import { getServerEnv, isResendConfigured, publicEnv } from "@/lib/env";

export function escapeEmailHtml(input: string): string {
  return String(input ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getResendClient(): Resend | null {
  if (!isResendConfigured()) return null;
  const env = getServerEnv();
  return new Resend(env.RESEND_API_KEY);
}

export function isResendSandboxSender(): boolean {
  const env = getServerEnv();
  return env.RESEND_FROM_EMAIL.toLowerCase().includes("onboarding@resend.dev");
}

function safeBaseUrl(siteUrl?: string): string {
  if (!siteUrl || !/^https?:\/\//i.test(siteUrl)) return "";
  return siteUrl.replace(/\/$/, "");
}

function buildEmailLayout(
  title: string,
  bodyLines: string[],
  extraHtml = "",
  siteUrl?: string,
): string {
  const base = safeBaseUrl(
    siteUrl || publicEnv.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL,
  );
  const logoHtml = base
    ? `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle;padding-right:10px;"><img src="${escapeEmailHtml(`${base}/img/charminar-gold.png`)}" alt="Charminar Arena" height="40" style="display:block;border:0;height:40px;width:auto;" /></td><td style="vertical-align:middle;color:#FFFFFF;font-size:17px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">CHARMINAR <span style="color:#FBBF24;">ARENA</span></td></tr></table>`
    : `<div style="color:#FFFFFF;font-size:18px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">CHARMINAR <span style="color:#FBBF24;">ARENA</span></div>`;
  const paragraphs = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 12px;color:#D4D4D8;font-size:14px;line-height:1.6;">${escapeEmailHtml(line)}</p>`,
    )
    .join("");
  return `<!doctype html>
<html>
  <body style="margin:0;padding:28px 14px;background:#07070A;font-family:'Barlow',Arial,Helvetica,sans-serif;color:#F4F4F5;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px;margin:0 auto;background:#0C0C10;border:1px solid #27272A;border-top:4px solid #D4121A;border-radius:2px;">
      <tr>
        <td style="padding:24px 28px 18px;border-bottom:1px solid #1E1E24;background:#07070A;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="vertical-align:middle;">${logoHtml}</td>
              <td style="vertical-align:middle;text-align:right;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#FBBF24;">OFFICIAL DISPATCH</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <div style="display:inline-block;margin-bottom:10px;background:#D4121A;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;padding:3px 8px;border-radius:2px;">CHARMINAR ARENA</div>
          <h1 style="margin:0 0 16px;color:#F4F4F5;font-size:24px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;line-height:1.15;">${escapeEmailHtml(title)}</h1>
          ${paragraphs}
          ${extraHtml}
          <hr style="border:none;border-top:1px solid #27272A;margin:24px 0 16px;" />
          <p style="margin:0;color:#9CA3AF;font-size:12px;line-height:1.5;">Do not forward or share private room details outside your approved roster. View live updates anytime inside My Matches.</p>
          <p style="margin:8px 0 0;color:#71717A;font-size:11px;">&copy; ${new Date().getFullYear()} Charminar Arena. All rights reserved.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export interface SendIndividualResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
  skippedNotConfigured?: boolean;
}

/**
 * Low-level single-recipient send helper. NEVER accepts multiple recipients, CC, or BCC.
 */
export async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  idempotencyKey?: string;
}): Promise<SendIndividualResult> {
  const resend = getResendClient();
  if (!resend) {
    return { ok: false, skippedNotConfigured: true, error: "RESEND_API_KEY is not configured." };
  }
  const cleanTo = params.to.trim().toLowerCase();
  if (!cleanTo || !cleanTo.includes("@")) {
    return { ok: false, error: "Invalid recipient email address." };
  }
  const env = getServerEnv();
  try {
    const res = await resend.emails.send(
      {
        from: env.RESEND_FROM_EMAIL,
        to: cleanTo,
        subject: params.subject.replace(/[\r\n]+/g, " ").slice(0, 180),
        html: params.html,
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey.slice(0, 250) } : undefined,
    );
    if (res.error) {
      return { ok: false, error: res.error.message || "Resend rejected email." };
    }
    return { ok: true, providerMessageId: res.data?.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 300) : "Unknown Resend error.",
    };
  }
}

export function renderRoomEmailHtml(params: {
  recipientName: string;
  teamName: string;
  gameName: string;
  tournamentTitle: string;
  matchTitle: string;
  stage: string;
  startsAtIST: string;
  rulesReminder?: string;
  isUpdate?: boolean;
  deliveryMode: "include_credentials" | "login_to_view";
  roomId?: string;
  roomPassword?: string;
  siteUrl?: string;
}): string {
  const baseUrl = safeBaseUrl(params.siteUrl);
  const matchesLinkHtml = baseUrl
    ? `<p style="margin:18px 0 0;"><a href="${escapeEmailHtml(baseUrl)}/my-matches" style="display:inline-block;background:#D4121A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;padding:12px 22px;border-radius:2px;">Open My Matches</a></p>`
    : "";

  const rulesBlock = params.rulesReminder?.trim()
    ? `<div style="margin:16px 0;background:#101015;border:1px solid #27272A;border-left:3px solid #4ADE80;padding:12px 14px;border-radius:2px;">
         <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#4ADE80;margin-bottom:4px;">Rules Reminder</div>
         <div style="font-size:13px;color:#D4D4D8;line-height:1.5;white-space:pre-line;">${escapeEmailHtml(params.rulesReminder.trim())}</div>
       </div>`
    : `<div style="margin:16px 0;background:#101015;border:1px solid #27272A;border-left:3px solid #4ADE80;padding:12px 14px;border-radius:2px;">
         <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#4ADE80;margin-bottom:4px;">Rules Reminder</div>
         <div style="font-size:13px;color:#D4D4D8;line-height:1.5;">Join 15 minutes early. No emulators, cheats, teaming, or unauthorized spectators. Use your registered in-game ID.</div>
       </div>`;

  const warningBlock = `<div style="margin:16px 0;background:#2A1114;border:1px solid #7F1D1D;padding:12px 14px;border-radius:2px;">
      <div style="font-size:12px;font-weight:700;color:#FF6B6E;letter-spacing:0.6px;margin-bottom:4px;">SECURITY WARNING — DO NOT SHARE</div>
      <div style="font-size:12px;color:#FECACA;line-height:1.5;">Sharing or forwarding these room details with outsiders can lead to immediate team disqualification. Note: emails can be forwarded, so treat this message as private.</div>
    </div>`;

  const bodyLines = [
    `Hi ${params.recipientName || "Player"} (${params.teamName || "Approved Squad"}),`,
    params.isUpdate
      ? `Your updated tournament room ID and password is available below for ${params.gameName} — ${params.tournamentTitle}.`
      : `Your tournament room ID and password is available below for ${params.gameName} — ${params.tournamentTitle}.`,
    `Match: ${params.matchTitle}${params.stage ? ` (${params.stage})` : ""}`,
    `Scheduled Start: ${params.startsAtIST}`,
  ];

  const credBox =
    params.deliveryMode === "login_to_view"
      ? `<div style="margin:18px 0;background:#101015;border:1px solid #27272A;border-left:4px solid #FBBF24;padding:18px 20px;border-radius:2px;">
           <div style="color:#FBBF24;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:6px;">Login Required to View Room Details</div>
           <div style="color:#D4D4D8;font-size:13px;line-height:1.5;">For maximum security, the Room ID and Password are not included in this email. Sign in to My Matches with your registered account to view and copy them.</div>
         </div>${matchesLinkHtml}${rulesBlock}${warningBlock}`
      : `<div style="margin:18px 0;background:#101015;border:1px solid #27272A;border-left:4px solid #FBBF24;padding:18px 20px;border-radius:2px;">
           <div style="color:#D4D4D8;font-size:12px;font-weight:600;margin-bottom:12px;">${params.isUpdate ? "Your updated tournament room ID and password is:" : "Your tournament room ID and password is:"}</div>
           <div style="color:#9CA3AF;font-size:10px;letter-spacing:1.6px;text-transform:uppercase;margin-bottom:4px;">Room ID</div>
           <div style="color:#FBBF24;font-size:22px;font-weight:800;letter-spacing:1.2px;font-family:monospace;margin-bottom:16px;">${escapeEmailHtml(params.roomId ?? "")}</div>
           <div style="color:#9CA3AF;font-size:10px;letter-spacing:1.6px;text-transform:uppercase;margin-bottom:4px;">Room Password</div>
           <div style="color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:1.2px;font-family:monospace;">${escapeEmailHtml(params.roomPassword ?? "")}</div>
         </div>${matchesLinkHtml}${rulesBlock}${warningBlock}`;

  return buildEmailLayout(
    params.isUpdate ? "UPDATED Room Details" : "Room Details Released",
    bodyLines,
    credBox,
    params.siteUrl,
  );
}

export function renderRegistrationEmailHtml(params: {
  teamName: string;
  tournamentTitle: string;
  status: "pending" | "approved" | "rejected" | "waitlisted" | "disqualified";
  reviewNote?: string | null;
  siteUrl?: string;
}): string {
  const baseUrl = safeBaseUrl(params.siteUrl);
  const linkHtml = baseUrl
    ? `<p style="margin:16px 0 0;"><a href="${escapeEmailHtml(baseUrl)}/my-matches" style="display:inline-block;background:#D4121A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;padding:11px 20px;border-radius:2px;">Open My Matches</a></p>`
    : "";

  const lines: string[] = [`Team: ${params.teamName}`, `Tournament: ${params.tournamentTitle}`];
  let title = "Registration Update";
  switch (params.status) {
    case "approved":
      title = "Squad Approved";
      lines.push("Congratulations! Your registration is approved.");
      lines.push("Sign in to My Matches to check lobby times and receive your private Room ID & Password once released.");
      break;
    case "rejected":
      title = "Registration Not Approved";
      lines.push("Your registration for this tournament could not be approved.");
      break;
    case "waitlisted":
      title = "Added to Waitlist";
      lines.push("Your squad is currently on the waitlist. We will notify you if a slot opens up.");
      break;
    case "disqualified":
      title = "Registration Disqualified";
      lines.push("Your squad has been disqualified from this tournament.");
      break;
    default:
      title = "Registration Received";
      lines.push("Our admins will review your lineup shortly. You will receive an email once approved.");
  }
  if (params.reviewNote?.trim()) {
    lines.push(`Admin note: ${params.reviewNote.trim()}`);
  }
  return buildEmailLayout(title, lines, linkHtml, params.siteUrl);
}

export function renderScheduleChangeEmailHtml(params: {
  tournamentTitle: string;
  matchTitle: string;
  oldTimeIST?: string;
  newTimeIST: string;
  reason?: string;
}): string {
  const lines = [
    `Tournament: ${params.tournamentTitle}`,
    `Match: ${params.matchTitle}`,
    ...(params.oldTimeIST ? [`Previous start time: ${params.oldTimeIST}`] : []),
    `Updated start time: ${params.newTimeIST}`,
    ...(params.reason ? [`Reason: ${params.reason}`] : []),
    "Check My Matches before the new start time for room release updates.",
  ];
  return buildEmailLayout("Match Schedule Updated", lines);
}

export function renderSuspensionEmailHtml(params: {
  displayName: string;
  reason: string;
  isPermanent: boolean;
  untilIST?: string | null;
}): string {
  const lines = [
    `Hi ${params.displayName || "Player"},`,
    params.isPermanent
      ? "Your Charminar Arena account has been permanently banned from tournaments and room access."
      : `Your Charminar Arena account has been temporarily suspended${params.untilIST ? ` until ${params.untilIST}` : ""}.`,
    `Reason: ${params.reason}`,
    params.isPermanent
      ? "If you believe this was a mistake, reply via our Contact Desk."
      : "Your access will automatically restore once the suspension period ends.",
  ];
  return buildEmailLayout(
    params.isPermanent ? "Account Permanently Banned" : "Account Suspended",
    lines,
  );
}

export function renderTournamentNoticeEmailHtml(params: {
  tournamentTitle: string;
  kind: "cancelled" | "postponed" | "announcement";
  subject?: string;
  message: string;
  newTimeIST?: string | null;
}): string {
  const title =
    params.kind === "cancelled"
      ? "Tournament Cancelled"
      : params.kind === "postponed"
        ? "Tournament Postponed"
        : params.subject || "Tournament Announcement";
  const lines = [
    `Tournament: ${params.tournamentTitle}`,
    ...(params.newTimeIST ? [`New scheduled start: ${params.newTimeIST}`] : []),
    params.message,
  ];
  return buildEmailLayout(title, lines);
}

export function renderSecurityAlertEmailHtml(params: {
  action: string;
  actorName: string;
  actorRole: string;
  summary: string;
  ipAddress?: string;
  timestampIST: string;
}): string {
  const lines = [
    `Action: ${params.action}`,
    `Performed by: ${params.actorName} (${params.actorRole})`,
    `Summary: ${params.summary}`,
    `IP Address: ${params.ipAddress || "unknown"}`,
    `Time: ${params.timestampIST}`,
    "Review the full immutable Audit Log in Admin Desk immediately if this was unexpected.",
  ];
  return buildEmailLayout("Sensitive Admin Action Alert", lines);
}

// Backwards-compatible convenience wrappers (ALL strictly individual sends — NEVER BCC!)
export async function sendRegistrationReceivedEmail(params: {
  to: string;
  teamName: string;
  tournamentTitle: string;
  status: string;
}): Promise<boolean> {
  const res = await sendSingleEmail({
    to: params.to,
    subject: `Registration received — ${params.tournamentTitle}`,
    html: renderRegistrationEmailHtml({
      teamName: params.teamName,
      tournamentTitle: params.tournamentTitle,
      status: "pending",
    }),
  });
  return res.ok;
}

export async function sendRegistrationApprovedEmail(params: {
  to: string;
  teamName: string;
  tournamentTitle: string;
}): Promise<boolean> {
  const res = await sendSingleEmail({
    to: params.to,
    subject: `Approved! ${params.teamName} is in ${params.tournamentTitle}`,
    html: renderRegistrationEmailHtml({
      teamName: params.teamName,
      tournamentTitle: params.tournamentTitle,
      status: "approved",
    }),
  });
  return res.ok;
}

/**
 * Fixed: sends strictly INDIVIDUAL emails (never CC or BCC lists!).
 */
export async function sendScheduleChangeEmail(params: {
  to: string[];
  tournamentTitle: string;
  matchTitle: string;
  newTimeIST: string;
  oldTimeIST?: string;
  reason?: string;
}): Promise<boolean> {
  const unique = [...new Set(params.to.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (unique.length === 0) return false;
  const html = renderScheduleChangeEmailHtml({
    tournamentTitle: params.tournamentTitle,
    matchTitle: params.matchTitle,
    newTimeIST: params.newTimeIST,
    oldTimeIST: params.oldTimeIST,
    reason: params.reason,
  });
  let anyOk = false;
  for (const email of unique) {
    const res = await sendSingleEmail({
      to: email,
      subject: `Schedule update — ${params.matchTitle}`,
      html,
    });
    if (res.ok) anyOk = true;
  }
  return anyOk;
}

export interface RoomCredentialRecipient {
  email: string;
  name: string;
  teamName: string;
}

export interface RoomEmailSummary {
  configured: boolean;
  sandboxSender: boolean;
  recipients: number;
  queued: number;
  sent: number;
  failed: number;
  skippedDuplicate: number;
}
