// Plain ES JavaScript runtime helper for Charminar Arena WebAssembly scoring & WebGPU checks.

const PLACEMENT_TABLE = [0, 12, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * Loads `public/wasm/scoring.wasm` via WebAssembly streaming instantiation.
 * Returns callable tournament functions plus source flag ("wasm" | "js-fallback").
 */
export async function loadScoringRuntime() {
  try {
    const res = await fetch("/wasm/scoring.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const exp = instance.exports;
    if (
      typeof exp.calc_score === "function" &&
      typeof exp.tiebreak_cmp === "function" &&
      typeof exp.lobby_seed === "function"
    ) {
      return {
        engine: "wasm",
        calcScore: (placement, elims) => Number(exp.calc_score(placement | 0, elims | 0)),
        tiebreakCmp: (ta, ea, tb, eb) =>
          Number(exp.tiebreak_cmp(ta | 0, ea | 0, tb | 0, eb | 0)),
        lobbySeed: (teamCount, roundNum) =>
          Number(exp.lobby_seed(teamCount | 0, roundNum | 0)),
      };
    }
    throw new Error("Missing expected WebAssembly exports");
  } catch {
    return {
      engine: "js-fallback",
      calcScore: (placement, elims) =>
        (placement >= 1 && placement <= 10 ? PLACEMENT_TABLE[placement] : 0) +
        Math.max(0, elims | 0),
      tiebreakCmp: (ta, ea, tb, eb) => {
        if (ta !== tb) return ta > tb ? 1 : -1;
        if (ea !== eb) return ea > eb ? 1 : -1;
        return 0;
      },
      lobbySeed: (teamCount, roundNum) =>
        (Math.abs(teamCount * 31 + roundNum * 17) % 9000) + 1000,
    };
  }
}

/**
 * Generates an online custom-room code from a numeric seed (pure JS).
 */
export function formatRoomCode(seed, roundNum = 1) {
  const num = Math.max(0, Math.floor(Math.abs(seed)));
  const normalized = num >= 1000 && num <= 9999 ? num : (num % 9000) + 1000;
  return `CA-R${roundNum}-${String(normalized).padStart(4, "0")}`;
}

/**
 * Checks whether the current browser exposes WebGPU for WGSL shader execution.
 */
export async function checkWebGpuSupport() {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) {
    return false;
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}
