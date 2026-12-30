import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Download, Lock, Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import type { StandingsDivision, TournamentStatus } from "../data/tournament";
import { useArenaStore } from "../store/useArenaStore";

const ADMIN_SESSION_KEY = "ca_admin_unlocked";
const DEFAULT_PASSCODE = (import.meta.env.VITE_ADMIN_PASSCODE as string | undefined) || "charminar2027";

type AdminTab = "teams" | "standings" | "bracket" | "events" | "inbox" | "backup";

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/webp", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function downloadFile(name: string, content: string, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPanelModal({ onClose }: { onClose: () => void }) {
  const store = useArenaStore();
  const { state } = store;

  const [unlocked, setUnlocked] = useState(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [passInput, setPassInput] = useState("");
  const [passErr, setPassErr] = useState("");
  const [tab, setTab] = useState<AdminTab>("teams");
  const [toast, setToast] = useState("");

  // Teams tab state
  const [selectedTag, setSelectedTag] = useState<string>(state.teams[0]?.tag ?? "");
  const [newTeam, setNewTeam] = useState({ tag: "", name: "", city: "Hyderabad", captain: "", record: "0W – 0L", division: "Open", logoUrl: "" });
  const [newPlayer, setNewPlayer] = useState({ role: "Entry", ign: "", uid: "" });

  // Standings tab state
  const [divKey, setDivKey] = useState<StandingsDivision>("overall");
  const [newRow, setNewRow] = useState({ tag: "", team: "", city: "Hyderabad", matches: 0, wins: 0, elims: 0, placementPts: 0 });

  // Events tab state
  const [newEvent, setNewEvent] = useState({ title: "", date: "15 MAR 2027", dayTime: "SUN · 14:00 IST", format: "Squads · 4v4 Custom Rooms", reward: "Community Rank Points", filled: 0, capacity: 64, status: "UPCOMING" as TournamentStatus, summary: "" });

  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  };

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === DEFAULT_PASSCODE) {
      setUnlocked(true);
      setPassErr("");
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      } catch {
        // Ignore storage error
      }
    } else {
      setPassErr("Incorrect admin passcode.");
    }
  };

  const handleLogoUpload = async (tag: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      store.updateTeam(tag, { logoUrl: dataUrl });
      flash(`Updated logo for ${tag}`);
    } catch {
      flash("Could not read image file.");
    }
    e.target.value = "";
  };

  const handleNewTeamLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setNewTeam((t) => ({ ...t, logoUrl: dataUrl }));
    } catch {
      flash("Could not read logo image.");
    }
    e.target.value = "";
  };

  const handleAddTeam = (e: FormEvent) => {
    e.preventDefault();
    const tag = newTeam.tag.trim().toUpperCase().slice(0, 4);
    if (!tag || !newTeam.name.trim()) return;
    const seed = `#${String(state.teams.length + 1).padStart(2, "0")}`;
    store.addTeam({
      seed,
      tag,
      name: newTeam.name.trim(),
      city: newTeam.city.trim() || "Hyderabad",
      captain: newTeam.captain.trim() || "TBD",
      record: newTeam.record.trim() || "0W – 0L",
      division: newTeam.division,
      logoUrl: newTeam.logoUrl || undefined,
      roster: [],
    });
    setSelectedTag(tag);
    setNewTeam({ tag: "", name: "", city: "Hyderabad", captain: "", record: "0W – 0L", division: "Open", logoUrl: "" });
    flash(`Added team [${tag}]`);
  };

  const handleAddPlayer = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTag || !newPlayer.ign.trim()) return;
    store.addPlayer(selectedTag, {
      role: newPlayer.role,
      ign: newPlayer.ign.trim().toUpperCase(),
      uid: newPlayer.uid.trim() || undefined,
    });
    setNewPlayer({ role: "Entry", ign: "", uid: "" });
    flash(`Added player to [${selectedTag}]`);
  };

  const activeTeam = state.teams.find((t) => t.tag === selectedTag) ?? state.teams[0];

  return (
    <div
      className="ca-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Admin control panel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ca-admin-shell">
        <div className="ca-modal-top">
          <div>
            <span className="es-kicker">Admin Control Panel</span>
            <h2 className="ca-admin-title">Manage Teams, Logos, Rosters &amp; Events</h2>
          </div>
          <div className="ca-admin-top-actions">
            {toast && <span className="es-badge es-badge--red">{toast}</span>}
            {unlocked && (
              <button
                type="button"
                className="ca-oval"
                onClick={() => {
                  setUnlocked(false);
                  try {
                    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
                  } catch {
                    // Ignore
                  }
                }}
              >
                <Lock size={13} aria-hidden="true" />
                <span>Lock</span>
              </button>
            )}
            <button type="button" className="ca-oval" aria-label="Close admin panel" onClick={onClose}>
              <X size={14} aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {!unlocked ? (
          <form className="ca-admin-lock" onSubmit={handleUnlock}>
            <p className="es-sec-sub">
              Enter the local admin passcode to add team logos, players, standings, bracket results, and events.
              Default local passcode: <code>charminar2027</code> (override via <code>VITE_ADMIN_PASSCODE</code>).
            </p>
            <div className="ca-admin-lock-row">
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Enter admin passcode"
                aria-label="Admin passcode"
                className="es-search"
              />
              <button type="submit" className="es-btn es-btn--primary">
                Unlock Admin
              </button>
            </div>
            {passErr && <span className="es-err">{passErr}</span>}
            <p className="es-demo-note">
              Changes save live in browser storage and update the site immediately. Use Backup → Export JSON to share updates or connect a database later.
            </p>
          </form>
        ) : (
          <>
            <div className="es-tabs es-tabs--tight" role="tablist">
              {(
                [
                  ["teams", `Teams & Logos (${state.teams.length})`],
                  ["standings", "Standings"],
                  ["bracket", "Bracket"],
                  ["events", `Events (${state.tournaments.length})`],
                  ["inbox", `Inbox (${state.registrations.length + state.campusRequests.length})`],
                  ["backup", "Backup"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={`es-tab ${tab === id ? "is-active" : ""}`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="ca-admin-body">
              {tab === "teams" && (
                <div className="ca-admin-split">
                  <div>
                    <h3 className="ca-admin-h">Add New Team</h3>
                    <form className="ca-admin-form" onSubmit={handleAddTeam}>
                      <div className="es-form-2">
                        <input placeholder="TAG (e.g. HYD)" maxLength={4} value={newTeam.tag} onChange={(e) => setNewTeam((t) => ({ ...t, tag: e.target.value }))} required />
                        <input placeholder="Team Name" value={newTeam.name} onChange={(e) => setNewTeam((t) => ({ ...t, name: e.target.value }))} required />
                      </div>
                      <div className="es-form-2">
                        <input placeholder="City" value={newTeam.city} onChange={(e) => setNewTeam((t) => ({ ...t, city: e.target.value }))} />
                        <input placeholder="Captain" value={newTeam.captain} onChange={(e) => setNewTeam((t) => ({ ...t, captain: e.target.value }))} />
                      </div>
                      <div className="es-form-2">
                        <input placeholder="Logo URL (optional)" value={newTeam.logoUrl.startsWith("data:") ? "" : newTeam.logoUrl} onChange={(e) => setNewTeam((t) => ({ ...t, logoUrl: e.target.value }))} />
                        <label className="ca-file-btn">
                          <Upload size={13} aria-hidden="true" />
                          <span>{newTeam.logoUrl ? "Logo Ready" : "Upload Logo"}</span>
                          <input type="file" accept="image/*" hidden onChange={handleNewTeamLogo} />
                        </label>
                      </div>
                      <button type="submit" className="es-btn es-btn--primary">
                        <Plus size={14} aria-hidden="true" /> Add Team
                      </button>
                    </form>

                    <h3 className="ca-admin-h" style={{ marginTop: 22 }}>All Teams</h3>
                    <div className="ca-admin-list">
                      {state.teams.map((t) => (
                        <div
                          key={t.tag}
                          className={`ca-admin-item ${activeTeam?.tag === t.tag ? "is-selected" : ""}`}
                          onClick={() => setSelectedTag(t.tag)}
                        >
                          <div className="ca-admin-item-left">
                            {t.logoUrl ? (
                              <img src={t.logoUrl} alt={`${t.name} logo`} className="ca-logo-thumb" />
                            ) : (
                              <span className="es-tag">{t.tag}</span>
                            )}
                            <div>
                              <strong>{t.name}</strong>
                              <span className="ca-admin-sub">{t.roster.length} players · {t.city}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="ca-icon-del"
                            aria-label={`Delete ${t.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              store.deleteTeam(t.tag);
                              flash(`Deleted [${t.tag}]`);
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    {activeTeam ? (
                      <>
                        <h3 className="ca-admin-h">Manage [{activeTeam.tag}] {activeTeam.name}</h3>
                        <div className="ca-logo-box">
                          {activeTeam.logoUrl ? (
                            <img src={activeTeam.logoUrl} alt={`${activeTeam.name} logo`} className="ca-logo-preview" />
                          ) : (
                            <div className="ca-logo-empty">{activeTeam.tag}</div>
                          )}
                          <div className="ca-logo-actions">
                            <label className="es-mini-pill is-active" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                              <Upload size={12} aria-hidden="true" />
                              Upload Logo
                              <input type="file" accept="image/*" hidden onChange={(e) => handleLogoUpload(activeTeam.tag, e)} />
                            </label>
                            <input
                              type="url"
                              placeholder="Or paste logo URL..."
                              className="es-search"
                              value={activeTeam.logoUrl?.startsWith("data:") ? "" : activeTeam.logoUrl ?? ""}
                              onChange={(e) => store.updateTeam(activeTeam.tag, { logoUrl: e.target.value })}
                            />
                            {activeTeam.logoUrl && (
                              <button
                                type="button"
                                className="es-text-link"
                                onClick={() => store.updateTeam(activeTeam.tag, { logoUrl: undefined })}
                              >
                                Remove Logo
                              </button>
                            )}
                          </div>
                        </div>

                        <h3 className="ca-admin-h" style={{ marginTop: 18 }}>
                          Add Player to [{activeTeam.tag}]
                        </h3>
                        <form className="ca-admin-form" onSubmit={handleAddPlayer}>
                          <div className="es-form-2">
                            <select value={newPlayer.role} onChange={(e) => setNewPlayer((p) => ({ ...p, role: e.target.value }))}>
                              <option>IGL</option>
                              <option>Entry</option>
                              <option>Support</option>
                              <option>Flex</option>
                              <option>Sub</option>
                            </select>
                            <input placeholder="Player IGN" value={newPlayer.ign} onChange={(e) => setNewPlayer((p) => ({ ...p, ign: e.target.value }))} required />
                          </div>
                          <div className="es-form-2">
                            <input placeholder="Game UID (optional)" value={newPlayer.uid} onChange={(e) => setNewPlayer((p) => ({ ...p, uid: e.target.value }))} />
                            <button type="submit" className="es-btn es-btn--primary">
                              <Plus size={14} aria-hidden="true" /> Add Player
                            </button>
                          </div>
                        </form>

                        <ul className="ca-admin-roster">
                          {activeTeam.roster.length === 0 ? (
                            <li className="es-dim">No players added yet.</li>
                          ) : (
                            activeTeam.roster.map((p, idx) => (
                              <li key={`${p.ign}-${idx}`}>
                                <span>
                                  <strong className="es-tag">{p.role}</strong> {p.ign}{" "}
                                  {p.uid && <em className="es-dim">({p.uid})</em>}
                                </span>
                                <button
                                  type="button"
                                  className="ca-icon-del"
                                  aria-label={`Remove ${p.ign}`}
                                  onClick={() => {
                                    store.removePlayer(activeTeam.tag, idx);
                                    flash(`Removed ${p.ign}`);
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </li>
                            ))
                          )}
                        </ul>
                      </>
                    ) : (
                      <p className="es-dim">Select or add a team on the left.</p>
                    )}
                  </div>
                </div>
              )}

              {tab === "standings" && (
                <div>
                  <div className="es-pill-group" style={{ marginBottom: 14 }}>
                    {(["overall", "qualifier", "collegiate"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`es-mini-pill ${divKey === d ? "is-active" : ""}`}
                        onClick={() => setDivKey(d)}
                      >
                        {d}
                      </button>
                    ))}
                  </div>

                  <form
                    className="ca-admin-inline"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const tag = newRow.tag.trim().toUpperCase();
                      if (!tag || !newRow.team.trim()) return;
                      store.upsertStanding(divKey, {
                        rank: 1,
                        tag,
                        team: newRow.team.trim(),
                        city: newRow.city.trim() || "Hyderabad",
                        matches: Number(newRow.matches) || 0,
                        wins: Number(newRow.wins) || 0,
                        elims: Number(newRow.elims) || 0,
                        placementPts: Number(newRow.placementPts) || 0,
                        totalPts: (Number(newRow.placementPts) || 0) + (Number(newRow.elims) || 0),
                      });
                      setNewRow({ tag: "", team: "", city: "Hyderabad", matches: 0, wins: 0, elims: 0, placementPts: 0 });
                      flash(`Saved ${tag} in ${divKey}`);
                    }}
                  >
                    <input placeholder="TAG" maxLength={4} value={newRow.tag} onChange={(e) => setNewRow((r) => ({ ...r, tag: e.target.value }))} required />
                    <input placeholder="Team Name" value={newRow.team} onChange={(e) => setNewRow((r) => ({ ...r, team: e.target.value }))} required />
                    <input type="number" placeholder="MP" value={newRow.matches} onChange={(e) => setNewRow((r) => ({ ...r, matches: Number(e.target.value) }))} />
                    <input type="number" placeholder="W" value={newRow.wins} onChange={(e) => setNewRow((r) => ({ ...r, wins: Number(e.target.value) }))} />
                    <input type="number" placeholder="Elims" value={newRow.elims} onChange={(e) => setNewRow((r) => ({ ...r, elims: Number(e.target.value) }))} />
                    <input type="number" placeholder="Plc" value={newRow.placementPts} onChange={(e) => setNewRow((r) => ({ ...r, placementPts: Number(e.target.value) }))} />
                    <button type="submit" className="es-mini-pill is-active">Save Row</button>
                  </form>

                  <div className="es-table-scroll" style={{ marginTop: 14 }}>
                    <table className="es-table">
                      <thead>
                        <tr><th>#</th><th>Team</th><th>Elims</th><th>Plc</th><th>Total</th><th /></tr>
                      </thead>
                      <tbody>
                        {state.standings[divKey].map((row) => (
                          <tr key={row.tag}>
                            <td>0{row.rank}</td>
                            <td><span className="es-tag">{row.tag}</span> {row.team}</td>
                            <td>{row.elims}</td>
                            <td>{row.placementPts}</td>
                            <td><strong>{row.totalPts}</strong></td>
                            <td className="es-right">
                              <button type="button" className="ca-icon-del" onClick={() => store.deleteStanding(divKey, row.tag)}>
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "bracket" && (
                <div className="ca-admin-bracket">
                  {(["quarters", "semis"] as const).map((rk) =>
                    state.bracket[rk].map((m) => (
                      <div key={m.id} className="ca-admin-match">
                        <span className="es-tag">{m.round}</span>
                        <input value={m.teamA} onChange={(e) => store.updateMatch(rk, m.id, { teamA: e.target.value })} />
                        <input className="ca-score-in" value={m.scoreA} onChange={(e) => store.updateMatch(rk, m.id, { scoreA: e.target.value })} />
                        <input value={m.teamB} onChange={(e) => store.updateMatch(rk, m.id, { teamB: e.target.value })} />
                        <input className="ca-score-in" value={m.scoreB} onChange={(e) => store.updateMatch(rk, m.id, { scoreB: e.target.value })} />
                        <select value={m.winner ?? ""} onChange={(e) => store.updateMatch(rk, m.id, { winner: (e.target.value || undefined) as "A" | "B" | undefined })}>
                          <option value="">No win</option>
                          <option value="A">Win A</option>
                          <option value="B">Win B</option>
                        </select>
                      </div>
                    )),
                  )}
                  <div className="ca-admin-match">
                    <span className="es-tag">{state.bracket.final.round}</span>
                    <input value={state.bracket.final.teamA} onChange={(e) => store.updateMatch("final", "gf", { teamA: e.target.value })} />
                    <input className="ca-score-in" value={state.bracket.final.scoreA} onChange={(e) => store.updateMatch("final", "gf", { scoreA: e.target.value })} />
                    <input value={state.bracket.final.teamB} onChange={(e) => store.updateMatch("final", "gf", { teamB: e.target.value })} />
                    <input className="ca-score-in" value={state.bracket.final.scoreB} onChange={(e) => store.updateMatch("final", "gf", { scoreB: e.target.value })} />
                    <select value={state.bracket.final.winner ?? ""} onChange={(e) => store.updateMatch("final", "gf", { winner: (e.target.value || undefined) as "A" | "B" | undefined })}>
                      <option value="">No win</option>
                      <option value="A">Win A</option>
                      <option value="B">Win B</option>
                    </select>
                  </div>
                </div>
              )}

              {tab === "events" && (
                <div>
                  <form
                    className="ca-admin-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newEvent.title.trim()) return;
                      store.addTournament({
                        id: `evt-${Date.now().toString(36)}`,
                        title: newEvent.title.trim(),
                        shortTitle: newEvent.title.trim().slice(0, 18),
                        date: newEvent.date.trim() || "TBD",
                        dayTime: newEvent.dayTime.trim(),
                        mode: "Online · Play From Home",
                        format: newEvent.format.trim(),
                        reward: newEvent.reward.trim(),
                        filled: Number(newEvent.filled) || 0,
                        capacity: Number(newEvent.capacity) || 64,
                        status: newEvent.status,
                        summary: newEvent.summary.trim() || "Free play-from-home custom room event.",
                      });
                      setNewEvent({ title: "", date: "15 MAR 2027", dayTime: "SUN · 14:00 IST", format: "Squads · 4v4 Custom Rooms", reward: "Community Rank Points", filled: 0, capacity: 64, status: "UPCOMING", summary: "" });
                      flash("Added event");
                    }}
                  >
                    <div className="es-form-2">
                      <input placeholder="Event Title" value={newEvent.title} onChange={(e) => setNewEvent((v) => ({ ...v, title: e.target.value }))} required />
                      <input placeholder="Date (e.g. 15 MAR 2027)" value={newEvent.date} onChange={(e) => setNewEvent((v) => ({ ...v, date: e.target.value }))} />
                    </div>
                    <div className="es-form-2">
                      <input placeholder="Format" value={newEvent.format} onChange={(e) => setNewEvent((v) => ({ ...v, format: e.target.value }))} />
                      <select value={newEvent.status} onChange={(e) => setNewEvent((v) => ({ ...v, status: e.target.value as TournamentStatus }))}>
                        <option value="REG OPEN">REG OPEN</option>
                        <option value="INVITATIONAL">INVITATIONAL</option>
                        <option value="UPCOMING">UPCOMING</option>
                      </select>
                    </div>
                    <button type="submit" className="es-btn es-btn--primary">
                      <Plus size={14} aria-hidden="true" /> Add Online Event
                    </button>
                  </form>

                  <div className="ca-admin-list" style={{ marginTop: 18 }}>
                    {state.tournaments.map((t) => (
                      <div key={t.id} className="ca-admin-item">
                        <div>
                          <strong>{t.title}</strong>
                          <span className="ca-admin-sub">
                            {t.date} · {t.filled}/{t.capacity} · {t.status}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <button
                            type="button"
                            className={`es-mini-pill ${t.featured ? "is-active" : ""}`}
                            onClick={() => store.updateTournament(t.id, { featured: true })}
                          >
                            {t.featured ? "Featured" : "Feature"}
                          </button>
                          <button type="button" className="ca-icon-del" onClick={() => store.deleteTournament(t.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "inbox" && (
                <div className="ca-admin-split">
                  <div>
                    <h3 className="ca-admin-h">Squad Registrations ({state.registrations.length})</h3>
                    <div className="ca-admin-list">
                      {state.registrations.length === 0 ? (
                        <p className="es-dim">New submissions from #contact appear here automatically.</p>
                      ) : (
                        state.registrations.map((r) => (
                          <div key={r.id} className="ca-admin-item">
                            <div>
                              <strong>[{r.tag}] {r.squadName}</strong>
                              <span className="ca-admin-sub">{r.discord} · {r.email} · {r.id}</span>
                            </div>
                            <select value={r.status} onChange={(e) => store.setRegistrationStatus(r.id, e.target.value as "PENDING" | "APPROVED" | "WAITLIST")}>
                              <option value="PENDING">PENDING</option>
                              <option value="APPROVED">APPROVED</option>
                              <option value="WAITLIST">WAITLIST</option>
                            </select>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="ca-admin-h">College Requests ({state.campusRequests.length})</h3>
                    <div className="ca-admin-list">
                      {state.campusRequests.length === 0 ? (
                        <p className="es-dim">New submissions from #campus appear here automatically.</p>
                      ) : (
                        state.campusRequests.map((c) => (
                          <div key={c.id} className="ca-admin-item">
                            <div>
                              <strong>{c.institution}</strong>
                              <span className="ca-admin-sub">{c.coordinator} · {c.email} · {c.expectedTeams} squads</span>
                            </div>
                            <select value={c.status} onChange={(e) => store.setCampusStatus(c.id, e.target.value as "PENDING" | "REPLIED" | "SCHEDULED")}>
                              <option value="PENDING">PENDING</option>
                              <option value="REPLIED">REPLIED</option>
                              <option value="SCHEDULED">SCHEDULED</option>
                            </select>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {tab === "backup" && (
                <div className="ca-admin-backup">
                  <p className="es-sec-sub">
                    Export all teams, uploaded logos, rosters, standings, bracket results, and submissions as JSON — or restore a previous backup.
                  </p>
                  <div className="es-pass-actions">
                    <button
                      type="button"
                      className="es-btn es-btn--primary"
                      onClick={() => downloadFile("charminar-arena-backup.json", store.exportJson())}
                    >
                      <Download size={14} aria-hidden="true" /> Export JSON
                    </button>
                    <button
                      type="button"
                      className="es-btn es-btn--ghost"
                      onClick={() => importRef.current?.click()}
                    >
                      <Upload size={14} aria-hidden="true" /> Import JSON
                    </button>
                    <input
                      ref={importRef}
                      type="file"
                      accept="application/json"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        file.text().then((txt) => {
                          const res = store.importJson(txt);
                          flash(res.ok ? "Backup imported" : res.error || "Import failed");
                        });
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      className="es-btn es-btn--ghost"
                      onClick={() => {
                        store.resetAll();
                        flash("Reset to defaults");
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" /> Reset Defaults
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
