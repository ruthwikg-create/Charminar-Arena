import { describe, expect, it, beforeAll } from "vitest";
import crypto from "crypto";
import {
  aggregateLeaderboard,
  buildSingleEliminationSkeleton,
  calculateMatchScore,
  getRegistrationEligibility,
} from "@/lib/scoring";
import { decryptRoomSecret, encryptRoomSecret } from "@/lib/crypto";
import { validateImageUploadBytes } from "@/lib/security";
import { isSafeInternalRedirect } from "@/lib/utils";
import { registrationSchema } from "@/lib/validation";

describe("Points Calculation & Leaderboards", () => {
  it("computes placement + kill + bonus - penalty accurately", () => {
    const score = calculateMatchScore(
      { placement: 1, kills: 11, bonusPoints: 2, penaltyPoints: 1 },
      { "1": 10, "2": 6, "3": 5 },
      1.5,
    );
    expect(score.placementPoints).toBe(10);
    expect(score.killPoints).toBe(16.5);
    expect(score.totalPoints).toBe(27.5);
  });

  it("assigns 0 placement points for unranked placement", () => {
    const score = calculateMatchScore({ placement: 16, kills: 3 }, { "1": 10 }, 1);
    expect(score.placementPoints).toBe(0);
    expect(score.totalPoints).toBe(3);
  });

  it("rejects negative penalties or invalid placement", () => {
    expect(() => calculateMatchScore({ placement: 0, kills: 1 })).toThrow();
    expect(() => calculateMatchScore({ placement: 1, kills: 1, penaltyPoints: -2 })).toThrow();
  });

  it("aggregates leaderboard and honors custom tie-break order", () => {
    const raw = [
      {
        team_id: "t1",
        team_name: "Alpha",
        team_tag: "ALP",
        placement: 2,
        kills: 10,
        placement_points: 6,
        kill_points: 10,
        total_points: 16,
      },
      {
        team_id: "t2",
        team_name: "Bravo",
        team_tag: "BRV",
        placement: 1,
        kills: 6,
        placement_points: 10,
        kill_points: 6,
        total_points: 16,
      },
    ];
    // Default tie-break prefers wins after total_points
    const byWins = aggregateLeaderboard(raw, ["total_points", "wins", "kills"]);
    expect(byWins[0]?.team_id).toBe("t2");
    // Custom tie-break prefers kills after total_points
    const byKills = aggregateLeaderboard(raw, ["total_points", "kills", "wins"]);
    expect(byKills[0]?.team_id).toBe("t1");
  });

  it("builds a valid single-elimination bracket skeleton", () => {
    const bracket = buildSingleEliminationSkeleton(["a", "b", "c", "d"]);
    expect(bracket).toHaveLength(3);
    expect(bracket[0]?.stage).toBe("Semifinals");
    expect(bracket[2]?.stage).toBe("Grand Final");
    expect(bracket[0]?.next_match_round).toBe(2);
  });
});

describe("Slot Limits & Registration Eligibility", () => {
  it("blocks registration when all slots are filled", () => {
    const res = getRegistrationEligibility({
      status: "registration_open",
      max_slots: 16,
      used_slots: 16,
    });
    expect(res.canRegister).toBe(false);
    expect(res.reason).toContain("filled");
  });

  it("blocks registration when closed, live, or deadline passed", () => {
    expect(
      getRegistrationEligibility({ status: "live", max_slots: 16, used_slots: 4 }).canRegister,
    ).toBe(false);
    expect(
      getRegistrationEligibility({
        status: "closed",
        max_slots: 16,
        used_slots: 4,
        closed_reason: "Admin locked lobby.",
      }).reason,
    ).toBe("Admin locked lobby.");
    expect(
      getRegistrationEligibility(
        {
          status: "registration_open",
          max_slots: 16,
          used_slots: 4,
          registration_closes_at: "2020-01-01T00:00:00Z",
        },
        new Date("2026-01-01T00:00:00Z"),
      ).canRegister,
    ).toBe(false);
  });

  it("allows valid open tournament with remaining slots", () => {
    expect(
      getRegistrationEligibility({
        status: "registration_open",
        max_slots: 16,
        used_slots: 15,
      }).canRegister,
    ).toBe(true);
  });
});

describe("Room Secret Encryption & Privacy", () => {
  beforeAll(() => {
    process.env.ROOM_SECRET_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
  });

  it("encrypts and decrypts room credentials cleanly with random IVs", () => {
    const c1 = encryptRoomSecret("HYD-PASS-9981");
    const c2 = encryptRoomSecret("HYD-PASS-9981");
    expect(c1).not.toBe("HYD-PASS-9981");
    expect(c1).not.toBe(c2);
    expect(decryptRoomSecret(c1)).toBe("HYD-PASS-9981");
    expect(decryptRoomSecret(c2)).toBe("HYD-PASS-9981");
  });

  it("rejects tampered ciphertext", () => {
    const encrypted = encryptRoomSecret("SECRET123");
    const parts = encrypted.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptRoomSecret(parts.join(":"))).toThrow();
  });
});

describe("Input Security & Validation", () => {
  it("blocks open redirects", () => {
    expect(isSafeInternalRedirect("/tournaments")).toBe(true);
    expect(isSafeInternalRedirect("//evil.com")).toBe(false);
    expect(isSafeInternalRedirect("https://evil.com")).toBe(false);
    expect(isSafeInternalRedirect("/\\evil.com")).toBe(false);
  });

  it("requires guardian consent for minor registrations", () => {
    const invalid = registrationSchema.safeParse({
      tournament_id: "50000000-0000-4000-8000-000000000001",
      team_name: "Deccan Youth",
      captain_ign: "Blade",
      captain_in_game_id: "BGMI-1234",
      captain_phone: "9876543210",
      members: [],
      is_minor_declared: true,
      guardian_consent: false,
      guardian_name: "",
      accepted_rules: true,
    });
    expect(invalid.success).toBe(false);
  });

  it("rejects duplicate in-game IDs within one lineup", () => {
    const dup = registrationSchema.safeParse({
      tournament_id: "50000000-0000-4000-8000-000000000001",
      team_name: "Deccan Dup",
      captain_ign: "Cap",
      captain_in_game_id: "ID-999",
      captain_phone: "9876543210",
      members: [{ in_game_name: "Two", in_game_id: "id-999" }],
      is_minor_declared: false,
      guardian_consent: false,
      accepted_rules: true,
    });
    expect(dup.success).toBe(false);
  });

  it("validates upload magic bytes and rejects SVG/HTML", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    expect(validateImageUploadBytes(png).ok).toBe(true);
    const svg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    expect(validateImageUploadBytes(svg).ok).toBe(false);
  });
});
