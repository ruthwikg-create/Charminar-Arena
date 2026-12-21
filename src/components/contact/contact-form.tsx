"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { playSfx } from "@/lib/sound";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; text: string }>({
    kind: "idle",
    text: "",
  });
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus({ kind: "idle", text: "" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatus({ kind: "err", text: json.error || "Could not send message." });
        void playSfx("error");
      } else {
        setStatus({ kind: "ok", text: json.message || "Message received." });
        setName("");
        setEmail("");
        setPhone("");
        setSubject("");
        setMessage("");
        void playSfx("success");
      }
    } catch {
      setStatus({ kind: "err", text: "Network error. Please try again." });
      void playSfx("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="chamfer border brass-hairline bg-night-elevated/92 p-6 sm:p-8 space-y-4"
    >
      {status.kind !== "idle" ? (
        <div
          className={`border px-4 py-3 text-sm ${
            status.kind === "ok"
              ? "border-teal/60 bg-teal/15 text-teal-bright"
              : "border-lac bg-lac/15 text-[#ff9aa7]"
          }`}
        >
          {status.text}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs uppercase tracking-wider text-brass">Your Name *</span>
          <input
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs uppercase tracking-wider text-brass">Email *</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
          />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs uppercase tracking-wider text-brass">Phone (Optional)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs uppercase tracking-wider text-brass">Subject *</span>
          <input
            required
            minLength={3}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-10 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-xs uppercase tracking-wider text-brass">Message *</span>
        <textarea
          required
          minLength={10}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full border border-brass/30 bg-night p-3 text-sm text-ivory"
        />
      </label>
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? "Sending…" : "Send Message"}
      </Button>
    </form>
  );
}
