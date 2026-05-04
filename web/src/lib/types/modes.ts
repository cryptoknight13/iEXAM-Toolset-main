/** Top-level operating modes. Only ACG is functionally implemented. */
export const MODES = ["acg", "rg", "sg"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
  acg: "Attack-Connectivity Graph",
  rg: "Resiliency Graph",
  sg: "Safety Graph",
};

export const MODE_SHORT: Record<Mode, string> = {
  acg: "ACG",
  rg: "RG",
  sg: "SG",
};

export const ENABLED_MODES: readonly Mode[] = ["acg"];

export function isMode(value: string): value is Mode {
  return (MODES as readonly string[]).includes(value);
}
