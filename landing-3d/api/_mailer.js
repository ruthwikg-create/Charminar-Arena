import nodemailer from "nodemailer";

export const DEFAULT_GMAIL = "charminararena@gmail.com";

export function getMailConfig() {
  const user = (process.env.GMAIL_USER || DEFAULT_GMAIL).trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || "").trim();
  const notifyTo = (process.env.NOTIFY_EMAIL || user).trim();
  return { user, pass, notifyTo, configured: Boolean(user && pass) };
}

export function createGmailTransport() {
  const { user, pass } = getMailConfig();
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
