"use client";

import { useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import type { Tournament } from "@/lib/types";
import { requiredMembersForMode } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { playSfx } from "@/lib/sound";

interface MemberDraft {
  in_game_name: string;
  in_game_id: string;
}

export function RegistrationForm({
  tournament,
  signedIn,
  clerkEnabled,
  supabaseEnabled,
}: {
  tournament: Tournament;
  signedIn: boolean;
  clerkEnabled: boolean;
  supabaseEnabled: boolean;
}) {
  const totalRequired = requiredMembersForMode(tournament.mode);
  const extraCount = totalRequired - 1;

  const [step, setStep] = useState<"details" | "review" | "done">("details");
  const [teamName, setTeamName] = useState("");
  const [captainIgn, setCaptainIgn] = useState("");
  const [captainId, setCaptainId] = useState("");
  const [captainPhone, setCaptainPhone] = useState("");
  const [members, setMembers] = useState<MemberDraft[]>(() =>
    Array.from({ length: extraCount }, () => ({ in_game_name: "", in_game_id: "" })),
  );
  const [isMinor, setIsMinor] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [guardianName, setGuardianName] = useState("");
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regId, setRegId] = useState<string | null>(null);

  const updateMember = (idx: number, field: keyof MemberDraft, val: string) => {
    setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptedRules) {
      setError("Please accept the tournament rules to continue.");
      void playSfx("error");
      return;
    }
    if (isMinor && (!guardianConsent || guardianName.trim().length < 2)) {
      setError("Parent or guardian consent and name are required for players under 18.");
      void playSfx("error");
      return;
    }
    setStep("review");
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournament_id: tournament.id,
          team_name: teamName.trim(),
          captain_ign: captainIgn.trim(),
          captain_in_game_id: captainId.trim(),
          captain_phone: captainPhone.trim(),
          members: members.map((m) => ({
            in_game_name: m.in_game_name.trim(),
            in_game_id: m.in_game_id.trim(),
          })),
          is_minor_declared: isMinor,
          guardian_consent: guardianConsent,
          guardian_name: guardianName.trim(),
          accepted_rules: acceptedRules,
        }),
      });
      const json = (await res.json()) as { error?: string; data?: { registration_id?: string } };
      if (!res.ok) {
        setError(json.error || "Could not submit registration.");
        void playSfx("error");
        setSubmitting(false);
        return;
      }

      setRegId(json.data?.registration_id ?? null);
      setStep("done");
      void playSfx("success");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({
          particleCount: 95,
          spread: 72,
          origin: { y: 0.65 },
          colors: ["#C59B45", "#D7263D", "#12A594", "#E9DFC8"],
        });
      }
    } catch {
      setError("Network error while registering. Please try again.");
      void playSfx("error");
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "done") {
    return (
      <div className="chamfer border border-teal/60 bg-night-elevated/92 p-8 text-center space-y-5">
        <CheckCircle2 className="mx-auto h-12 w-12 text-teal-bright" />
        <h2 className="font-display text-2xl sm:text-3xl text-ivory">Registration Received</h2>
        <p className="text-sm sm:text-base text-ivory-muted max-w-lg mx-auto">
          <strong className="text-ivory">{teamName}</strong> is queued for{" "}
          <strong className="text-brass">{tournament.title}</strong>. Once an admin approves your
          lineup, encrypted Room ID & Password will unlock inside My Matches.
        </p>
        {regId ? (
          <div className="inline-block border brass-hairline bg-night px-4 py-2 text-xs font-mono text-brass">
            Reference: {regId}
          </div>
        ) : null}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button asChild variant="teal">
            <Link href="/my-matches">Go to My Matches</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/tournaments/${tournament.slug}`}>Back to Tournament</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!clerkEnabled || !supabaseEnabled ? (
        <div className="flex items-start gap-3 border border-brass/50 bg-brass/10 p-4 text-sm text-ivory">
          <ShieldAlert className="h-5 w-5 shrink-0 text-brass mt-0.5" />
          <p>
            You can preview the full {tournament.mode.toUpperCase()} registration form below.
            Live submissions require Clerk and Supabase credentials in{" "}
            <code className="font-mono text-brass">.env.local</code>.
          </p>
        </div>
      ) : null}

      {clerkEnabled && !signedIn ? (
        <div className="chamfer-sm border border-lac/60 bg-lac/10 p-6 space-y-3">
          <h3 className="font-display text-lg text-ivory">Sign In Required</h3>
          <p className="text-sm text-ivory-muted">
            To prevent duplicate entries and keep room passwords private, sign in with your
            verified account before submitting your team.
          </p>
          <Button asChild variant="primary">
            <Link href={`/sign-in?redirect_url=/register/${tournament.slug}`}>Sign In Now</Link>
          </Button>
        </div>
      ) : null}

      {step === "details" ? (
        <form
          onSubmit={handleReview}
          className="chamfer border brass-hairline bg-night-elevated/92 p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b brass-hairline pb-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
                Step 1 of 2 · Lineup Details
              </div>
              <h2 className="font-display text-xl text-ivory mt-1">
                {tournament.mode.toUpperCase()} Registration ({totalRequired} Player
                {totalRequired > 1 ? "s" : ""})
              </h2>
            </div>
            <span className="border border-teal/50 bg-teal/15 px-2.5 py-1 text-xs font-semibold text-teal-bright">
              Entry: {tournament.entry_fee > 0 ? `₹${tournament.entry_fee}` : "Free"}
            </span>
          </div>

          {error ? (
            <div className="border border-lac bg-lac/15 px-4 py-3 text-sm text-[#ff9aa7]">
              {error}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-brass">
                {tournament.mode === "solo" ? "Player Tag / Display Name" : "Team Name"} *
              </span>
              <input
                required
                minLength={2}
                maxLength={50}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Deccan Ronin"
                className="h-11 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-brass">
                Captain In-Game Name (IGN) *
              </span>
              <input
                required
                minLength={2}
                maxLength={40}
                value={captainIgn}
                onChange={(e) => setCaptainIgn(e.target.value)}
                placeholder="Exact IGN"
                className="h-11 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-brass">
                Captain In-Game ID *
              </span>
              <input
                required
                minLength={3}
                maxLength={40}
                value={captainId}
                onChange={(e) => setCaptainId(e.target.value)}
                placeholder="Character / UID"
                className="h-11 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-brass">
                Captain Phone Number (kept strictly private) *
              </span>
              <input
                required
                type="tel"
                value={captainPhone}
                onChange={(e) => setCaptainPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="h-11 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
              />
            </label>
          </div>

          {extraCount > 0 ? (
            <div className="space-y-4 border-t brass-hairline pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-ivory">
                Squad Members ({extraCount})
              </h3>
              {members.map((m, idx) => (
                <div key={idx} className="grid gap-3 sm:grid-cols-2 border border-white/10 bg-night/50 p-4">
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-ivory-muted">
                      Member {idx + 2} IGN *
                    </span>
                    <input
                      required
                      minLength={2}
                      maxLength={40}
                      value={m.in_game_name}
                      onChange={(e) => updateMember(idx, "in_game_name", e.target.value)}
                      className="h-10 w-full border border-brass/25 bg-night px-3 text-sm text-ivory"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-ivory-muted">
                      Member {idx + 2} In-Game ID *
                    </span>
                    <input
                      required
                      minLength={3}
                      maxLength={40}
                      value={m.in_game_id}
                      onChange={(e) => updateMember(idx, "in_game_id", e.target.value)}
                      className="h-10 w-full border border-brass/25 bg-night px-3 text-sm text-ivory"
                    />
                  </label>
                </div>
              ))}
            </div>
          ) : null}

          {/* Under-18 consent + rule acceptance */}
          <div className="space-y-3 border-t brass-hairline pt-5 text-sm">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isMinor}
                onChange={(e) => setIsMinor(e.target.checked)}
                className="mt-1 accent-brass"
              />
              <span className="text-ivory/85">
                I or a roster member am <strong>under 18 years old</strong>.
              </span>
            </label>

            {isMinor ? (
              <div className="space-y-3 border border-brass/40 bg-brass/5 p-4">
                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-wider text-brass">
                    Parent / Guardian Full Name *
                  </span>
                  <input
                    required={isMinor}
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="h-10 w-full border border-brass/30 bg-night px-3 text-sm text-ivory"
                  />
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={guardianConsent}
                    onChange={(e) => setGuardianConsent(e.target.checked)}
                    className="mt-1 accent-brass"
                  />
                  <span className="text-xs text-ivory/85">
                    I confirm a parent or legal guardian consents to participation and data
                    processing for this tournament.
                  </span>
                </label>
              </div>
            ) : null}

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={acceptedRules}
                onChange={(e) => setAcceptedRules(e.target.checked)}
                className="mt-1 accent-lac"
              />
              <span className="text-ivory/85">
                I accept the tournament rules, fair-play policy, and agree that phone numbers remain
                private with organizers only.
              </span>
            </label>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
            Review Registration →
          </Button>
        </form>
      ) : (
        <div className="chamfer border brass-hairline bg-night-elevated/92 p-6 sm:p-8 space-y-6">
          <div className="border-b brass-hairline pb-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
              Step 2 of 2 · Confirm Entry
            </div>
            <h2 className="font-display text-xl text-ivory mt-1">Review Before Submitting</h2>
          </div>

          {error ? (
            <div className="border border-lac bg-lac/15 px-4 py-3 text-sm text-[#ff9aa7]">
              {error}
            </div>
          ) : null}

          <dl className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="border border-white/10 bg-night/60 p-3">
              <dt className="text-[10px] uppercase tracking-wider text-ivory-muted">Tournament</dt>
              <dd className="text-ivory font-semibold">{tournament.title}</dd>
            </div>
            <div className="border border-white/10 bg-night/60 p-3">
              <dt className="text-[10px] uppercase tracking-wider text-ivory-muted">Team</dt>
              <dd className="text-ivory font-semibold">{teamName}</dd>
            </div>
            <div className="border border-white/10 bg-night/60 p-3">
              <dt className="text-[10px] uppercase tracking-wider text-ivory-muted">Captain</dt>
              <dd className="text-ivory">
                {captainIgn} ({captainId})
              </dd>
            </div>
            <div className="border border-white/10 bg-night/60 p-3">
              <dt className="text-[10px] uppercase tracking-wider text-ivory-muted">
                Private Phone
              </dt>
              <dd className="text-ivory">{captainPhone}</dd>
            </div>
          </dl>

          {members.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wider text-brass">Members</div>
              <ul className="divide-y divide-white/10 border border-white/10 bg-night/60 text-sm">
                {members.map((m, idx) => (
                  <li key={idx} className="flex items-center justify-between px-4 py-2">
                    <span className="text-ivory">{m.in_game_name}</span>
                    <span className="font-mono text-xs text-ivory-muted">{m.in_game_id}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep("details")}>
              ← Edit Details
            </Button>
            <Button
              variant="primary"
              disabled={submitting || !signedIn || !supabaseEnabled}
              onClick={() => void handleConfirm()}
            >
              {submitting ? "Submitting…" : "Confirm & Submit Registration"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
