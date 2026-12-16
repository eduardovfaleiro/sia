export type Tone = "surface" | "muted" | "accent" | "inverse" | "positive" | "caution" | "danger" | "neutral";

export const toneClasses: Record<Tone, string> = {
  surface: "bg-surface text-ink",
  muted: "bg-surface-muted text-ink",
  accent: "bg-accent text-accent-ink",
  inverse: "bg-ink text-surface",
  positive: "bg-positive text-positive-ink",
  caution: "bg-caution text-caution-ink",
  danger: "bg-danger text-danger-ink",
  neutral: "bg-neutral text-neutral-ink",
};
