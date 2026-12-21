import { Resend } from "resend";
import { getServerEnv, isResendConfigured } from "@/lib/env";

function escapeText(input: string): string {
  return input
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

function buildEmailLayout(title: string, bodyLines: string[]): string {
  const paragraphs = bodyLines
    .map((line) => `<p style="margin:0 0 12px;color:#E9DFC8;font-size:15px;line-height:1.6;">${escapeText(line)}</p>`)
    .join("");
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0D0B14;font-family:Arial,sans-serif;">
    <div style="max-width:560px;margin:0 auto;border:1px solid #C59B45;background:#13101F;padding:28px;">
      <div style="color:#C59B45;font-size:12px;letter-spacing:3px;text-transform:uppercase;margin-bottom:8px;">CHARMINAR ARENA // HYDERABAD</div>
      <h1 style="margin:0 0 18px;color:#E9DFC8;font-size:22px;">${escapeText(title)}</h1>
      ${paragraphs}
      <hr style="border:none;border-top:1px solid rgba(197,155,69,0.3);margin:20px 0;"/>
      <p style="margin:0;color:#9F9686;font-size:12px;">Never share your private Room ID or Password outside your approved roster. View match updates inside My Matches.</p>
    </div>
  </body>
</html>`;
}

export async function sendRegistrationReceivedEmail(params: {
  to: string;
  teamName: string;
  tournamentTitle: string;
  status: string;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) return false;
  const env = getServerEnv();
  try {
    await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: params.to,
      subject: `Registration received — ${params.tournamentTitle}`,
      html: buildEmailLayout("Registration Received", [
        `Team ${params.teamName} has been registered for ${params.tournamentTitle}.`,
        `Current status: ${params.status.toUpperCase()}.`,
        "Our admins will review your lineup shortly. You will receive another email once approved.",
      ]),
    });
    return true;
  } catch (err) {
    console.error("Resend error (received):", err instanceof Error ? err.message : "unknown");
    return false;
  }
}

export async function sendRegistrationApprovedEmail(params: {
  to: string;
  teamName: string;
  tournamentTitle: string;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend) return false;
  const env = getServerEnv();
  try {
    await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: params.to,
      subject: `Approved! ${params.teamName} is in ${params.tournamentTitle}`,
      html: buildEmailLayout("Squad Approved", [
        `Congratulations! Team ${params.teamName} is approved for ${params.tournamentTitle}.`,
        "Sign in to My Matches on Charminar Arena to check lobby times and unlock your encrypted Room ID & Password after release.",
      ]),
    });
    return true;
  } catch (err) {
    console.error("Resend error (approved):", err instanceof Error ? err.message : "unknown");
    return false;
  }
}

export async function sendScheduleChangeEmail(params: {
  to: string[];
  tournamentTitle: string;
  matchTitle: string;
  newTimeIST: string;
}): Promise<boolean> {
  const resend = getResendClient();
  if (!resend || params.to.length === 0) return false;
  const env = getServerEnv();
  try {
    await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: env.RESEND_FROM_EMAIL,
      bcc: params.to,
      subject: `Schedule update — ${params.matchTitle}`,
      html: buildEmailLayout("Match Schedule Updated", [
        `Tournament: ${params.tournamentTitle}`,
        `Match: ${params.matchTitle}`,
        `Updated start time: ${params.newTimeIST}`,
        "Please check My Matches 30 minutes prior to start for room release updates.",
      ]),
    });
    return true;
  } catch (err) {
    console.error("Resend error (schedule):", err instanceof Error ? err.message : "unknown");
    return false;
  }
}
