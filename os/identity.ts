/**
 * The three identity directions under exploration (docs/identity/directions.md).
 * None is final: the active one is a provisional default until Marlon chooses.
 * Visual tokens per direction live in app/globals.css under [data-identity="…"].
 */
export const IDENTITIES = {
  kelvin: {
    name: "Kelvin",
    version: "Kelvin 6500",
    build: "Build 0.1 (development)",
    boot: "Calibrating",
    tagline: "Warm calibration",
  },
  slate: {
    name: "Slate",
    version: "Slate, Take 01",
    build: "Build 0.1 (development)",
    boot: "Rolling",
    tagline: "Cut and sync",
  },
  umbra: {
    name: "Umbra",
    version: "Umbra 0.1",
    build: "Build 0.1 (development)",
    boot: "Starting",
    tagline: "Night gallery",
  },
} as const;

export type IdentityId = keyof typeof IDENTITIES;
export const IDENTITY_IDS = Object.keys(IDENTITIES) as IdentityId[];
/** Provisional default while the identity is open. */
export const DEFAULT_IDENTITY: IdentityId = "kelvin";
export const isIdentity = (v: unknown): v is IdentityId => typeof v === "string" && v in IDENTITIES;
