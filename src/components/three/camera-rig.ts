import type { CameraStopKey } from "@/store/arena-store";

export interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
}

/**
 * Every route and minaret has a dedicated camera stop in the persistent
 * Charminar night arena. Theatre.js sequences interpolate smoothly between
 * keyframes on the opening reveal, while CameraControls flies to each stop.
 */
export const CAMERA_STOPS: Record<CameraStopKey, CameraPose> = {
  home: { pos: [-3.4, 6.2, 23.8], target: [-2.1, 4.6, 0] },
  tournaments: { pos: [9.5, 6.2, 13.5], target: [0, 4.0, 0] },
  details: { pos: [0, 2.8, 8.8], target: [0, 2.6, 0] },
  register: { pos: [-6.2, 3.2, 10.2], target: [0, 2.5, 0] },
  matches: { pos: [5.8, 3.4, 9.6], target: [0, 2.4, 0] },
  leaderboards: { pos: [0, 10.5, 14.0], target: [0, 3.8, 0] },
  brackets: { pos: [-11.0, 7.2, 12.2], target: [0, 4.0, 0] },
  teams: { pos: [12.0, 4.5, 8.5], target: [0, 3.0, 0] },
  players: { pos: [-9.0, 3.0, 8.2], target: [-2.2, 2.2, 2.2] },
  schedule: { pos: [0, 14.0, 16.5], target: [0, 2.0, 0] },
  gallery: { pos: [11.0, 9.2, -10.5], target: [0, 4.0, 0] },
  news: { pos: [-11.2, 8.8, -11.0], target: [0, 4.0, 0] },
  contact: { pos: [0, 4.8, -16.2], target: [0, 3.5, 0] },
  privacy: { pos: [0, 15.5, -14.0], target: [0, 3.0, 0] },
  admin: { pos: [0, 20.0, 18.0], target: [0, 3.0, 0] },
  "minaret-bgmi": { pos: [-8.5, 9.0, 9.2], target: [-3.8, 6.2, 3.8] },
  "minaret-codm": { pos: [8.5, 9.0, 9.2], target: [3.8, 6.2, 3.8] },
  "minaret-ffmax": { pos: [-8.5, 9.0, -9.2], target: [-3.8, 6.2, -3.8] },
  "minaret-fl84": { pos: [8.5, 9.0, -9.2], target: [3.8, 6.2, -3.8] },
};

export interface MinaretGameConfig {
  slug: string;
  label: string;
  color: string;
  position: [number, number, number];
  stopKey: CameraStopKey;
}

export const MINARET_GAMES: MinaretGameConfig[] = [
  {
    slug: "bgmi",
    label: "BGMI",
    color: "#C59B45",
    position: [-3.8, 0, 3.8],
    stopKey: "minaret-bgmi",
  },
  {
    slug: "cod-mobile",
    label: "COD:M",
    color: "#D7263D",
    position: [3.8, 0, 3.8],
    stopKey: "minaret-codm",
  },
  {
    slug: "free-fire-max",
    label: "FF MAX",
    color: "#12A594",
    position: [-3.8, 0, -3.8],
    stopKey: "minaret-ffmax",
  },
  {
    slug: "farlight-84",
    label: "FL84",
    color: "#E9DFC8",
    position: [3.8, 0, -3.8],
    stopKey: "minaret-fl84",
  },
];
