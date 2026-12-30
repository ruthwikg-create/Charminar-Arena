import { createGmailTransport, escapeHtml, getMailConfig, isValidEmail } from "./_mailer.js";

/**
 * Vercel Serverless Function: POST /api/auth-email
 * Sends a welcome email (signup) or sign-in confirmation email (login)
 * directly from charminararena@gmail.com via Gmail SMTP.
 */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
  }

  const mode = body?.mode === "login" ? "login" : "signup";
  const name = String(body?.name || "Player").trim().slice(0, 80);
  const email = String(body?.email || "").trim().slice(0, 140);
  const discord = String(body?.discord || "").trim().slice(0, 60);

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const cfg = getMailConfig();
  if (!cfg.configured) {
    return res.status(503).json({
      configured: false,
      error: "Gmail SMTP is not configured on this server yet. Set GMAIL_USER and GMAIL_APP_PASSWORD in Vercel.",
    });
  }

  const isSignup = mode === "signup";
  const subject = isSignup
    ? "Welcome to Charminar Arena — Account Created"
    : "Charminar Arena — New Sign-In Confirmation";
  const timestampIst = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  try {
    const transporter = createGmailTransport();
    await transporter.sendMail({
      from: `Charminar Arena <${cfg.user}>`,
      to: email,
      subject,
      text: isSignup
        ? `Hi ${name},\n\nYour Charminar Arena account (${email}) is ready.\n${discord ? `Discord: ${discord}\n` : ""}\nEvery tournament runs free online from home — no separate physical arena, no live broadcast, no cash prize pool, and no DigiLocker or govt ID required.\n\nIf you did not create this account, reply to charminararena@gmail.com.\n\n— Charminar Arena`
        : `Hi ${name},\n\nWe detected a sign-in to your Charminar Arena account (${email}) at ${timestampIst} IST.\n\nIf this wasn't you, reply to charminararena@gmail.com immediately.\n\n— Charminar Arena`,
      html: `
        <div style="font-family:monospace;background:#0a0a0a;color:#f5f5f5;padding:24px;border:1px solid #dc1f3a;">
          <h2 style="margin:0 0 12px;color:#dc1f3a;">${isSignup ? "WELCOME TO CHARMINAR ARENA" : "SIGN-IN CONFIRMATION"}</h2>
          <p>Hi <strong>${escapeHtml(name)}</strong>,</p>
          <p>${
            isSignup
              ? `Your Charminar Arena account (<strong>${escapeHtml(email)}</strong>) has been created.`
              : `You signed in to <strong>${escapeHtml(email)}</strong> on ${escapeHtml(timestampIst)} IST.`
          }</p>
          ${discord ? `<p><strong>Discord:</strong> ${escapeHtml(discord)}</p>` : ""}
          <p style="color:#a8a8b0;font-size:12px;">Free online play-from-home tournaments · No separate arena · No live broadcast · No cash prize pool · No DigiLocker/ID.</p>
          <p style="color:#a8a8b0;font-size:12px;">Sent from ${escapeHtml(cfg.user)}</p>
        </div>
      `,
    });

    return res.status(200).json({ ok: true, sent: true, from: cfg.user });
  } catch (err) {
    console.error("auth-email error:", err?.message || err);
    return res.status(502).json({ error: "Failed to send email via Gmail SMTP." });
  }
}
