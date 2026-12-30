export interface ScoringRuntime {
  engine: "wasm" | "js-fallback";
  calcScore: (placement: number, elims: number) => number;
  tiebreakCmp: (totalA: number, elimsA: number, totalB: number, elimsB: number) => number;
  lobbySeed: (teamCount: number, roundNum: number) => number;
}

export function loadScoringRuntime(): Promise<ScoringRuntime>;
export function formatRoomCode(seed: number, roundNum?: number): string;
export function checkWebGpuSupport(): Promise<boolean>;
