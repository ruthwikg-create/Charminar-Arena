import { createGmailTransport, escapeHtml, getMailConfig, isValidEmail } from "./_mailer.js";

/**
 * Vercel Serverless Function: POST /api/campus-request
 * Sends university/college tournament hosting requests straight to charminararena@gmail.com
 * and sends an acknowledgement copy from charminararena@gmail.com to the coordinator.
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

  const institution = String(body?.institution || "").trim().slice(0, 140);
  const coordinator = String(body?.coordinator || "").trim().slice(0, 100);
  const email = String(body?.email || "").trim().slice(0, 140);
  const phone = String(body?.phone || "").trim().slice(0, 32);
  const expectedTeams = String(body?.expectedTeams || "").trim().slice(0, 20);
  const preferredDate = String(body?.preferredDate || "").trim().slice(0, 40);
  const notes = String(body?.notes || "").trim().slice(0, 1500);

  if (!institution || !coordinator || !isValidEmail(email) || notes.length < 6) {
    return res.status(400).json({
      error: "Please provide college/university name, coordinator name, valid email, and request details.",
    });
  }

  const cfg = getMailConfig();
  if (!cfg.configured) {
    return res.status(503).json({
      configured: false,
      error: "Gmail SMTP is not configured on this server yet. Set GMAIL_USER and GMAIL_APP_PASSWORD in Vercel.",
    });
  }

  try {
    const transporter = createGmailTransport();

    // 1. Send hosting request directly to charminararena@gmail.com
    await transporter.sendMail({
      from: `Charminar Arena <${cfg.user}>`,
      to: cfg.notifyTo,
      replyTo: email,
      subject: `[College Request] ${institution} — Online Tournament Inquiry`,
      text: [
        `New University / College Tournament Request`,
        `Institution: ${institution}`,
        `Coordinator: ${coordinator}`,
        `Email: ${email}`,
        phone ? `Phone / WhatsApp: ${phone}` : null,
        expectedTeams ? `Expected Squads: ${expectedTeams}` : null,
        preferredDate ? `Preferred Date: ${preferredDate}` : null,
        ``,
        `Details / Discord Info:`,
        notes,
      ]
        .filter(Boolean)
        .join("\n"),
      html: `
        <div style="font-family:monospace;background:#0a0a0a;color:#f5f5f5;padding:24px;border:1px solid #dc1f3a;">
          <h2 style="margin:0 0 14px;color:#dc1f3a;">NEW COLLEGE TOURNAMENT REQUEST</h2>
          <p><strong>Institution:</strong> ${escapeHtml(institution)}</p>
          <p><strong>Coordinator:</strong> ${escapeHtml(coordinator)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          ${phone ? `<p><strong>Phone / WhatsApp:</strong> ${escapeHtml(phone)}</p>` : ""}
          ${expectedTeams ? `<p><strong>Expected Squads:</strong> ${escapeHtml(expectedTeams)}</p>` : ""}
          ${preferredDate ? `<p><strong>Preferred Date:</strong> ${escapeHtml(preferredDate)}</p>` : ""}
          <hr style="border:0;border-top:1px solid #2e2e34;margin:16px 0;" />
          <p style="white-space:pre-wrap;">${escapeHtml(notes)}</p>
        </div>
      `,
    });

    // 2. Send confirmation copy from charminararena@gmail.com to the coordinator
    await transporter.sendMail({
      from: `Charminar Arena <${cfg.user}>`,
      to: email,
      subject: `We received your campus tournament request — ${institution}`,
      text: `Hi ${coordinator},\n\nThanks for reaching out from ${institution}. We received your online play-from-home tournament request at charminararena@gmail.com and will reply on this email.\n\nReminder: Charminar Arena runs free online custom rooms (no physical arena, no live broadcast, no cash prize pool, no DigiLocker/ID check).\n\n— Charminar Arena`,
    });

    return res.status(200).json({ ok: true, sent: true });
  } catch (err) {
    console.error("campus-request mail error:", err?.message || err);
    return res.status(502).json({ error: "Failed to deliver email via Gmail SMTP." });
  }
}
