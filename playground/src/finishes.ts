interface Finish {
  name: string;
  color?: string;
  translucent?: boolean;
}

export type FinishId =
  | "black"
  | "cobalt"
  | "emerald"
  | "smoke"
  | "red"
  | "bone";

export const finishes: Record<FinishId, Finish> = {
  black: { name: "Black" },
  cobalt: { name: "Cobalt", color: "#1555d6", translucent: true },
  emerald: { name: "Emerald", color: "#128a52", translucent: true },
  smoke: { name: "Smoke", color: "#4a4d55", translucent: true },
  red: { name: "Signal red", color: "#a81512" },
  bone: { name: "Bone", color: "#d9d5ca" },
};
