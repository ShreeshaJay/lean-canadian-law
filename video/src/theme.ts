import type { AccentTone } from "./types";

export const VIDEO_FPS = 60;
export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const VIDEO_DURATION_FRAMES = 5400;

export const ACT_RANGES = {
  act1: { start: 0, end: 1260, duration: 1260, label: "01 CORPUS ARCHITECTURE" },
  act2: { start: 1260, end: 2940, duration: 1680, label: "02 FAULTS & LINEAGE" },
  act3: { start: 2940, end: 4200, duration: 1260, label: "03 EN ≠ FR CONFLICT" },
  act4: { start: 4200, end: 5400, duration: 1200, label: "04 PARLIAMENT CI & CREDITS" },
} as const;

export const COLORS = {
  bgObsidian: "#06080F",
  bgDeep: "#0A0E1A",
  bgCard: "#0F1422",
  bgCardElevated: "#141B2E",
  bgCode: "#090D18",
  borderSubtle: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.18)",
  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#94A3B8",
  textDim: "#64748B",
  crimson: "#FF2E4C",
  crimsonSoft: "rgba(255, 46, 76, 0.16)",
  crimsonGlow: "rgba(255, 46, 76, 0.38)",
  cyan: "#38BDF8",
  cyanSoft: "rgba(56, 189, 248, 0.15)",
  cyanGlow: "rgba(56, 189, 248, 0.36)",
  amber: "#F59E0B",
  amberSoft: "rgba(245, 158, 11, 0.16)",
  amberGlow: "rgba(245, 158, 11, 0.36)",
  emerald: "#10B981",
  emeraldSoft: "rgba(16, 185, 129, 0.16)",
  emeraldGlow: "rgba(16, 185, 129, 0.36)",
} as const;

export const FONTS = {
  sans: '"Inter", "Segoe UI", "DejaVu Sans", system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", "Fira Code", "DejaVu Sans Mono", ui-monospace, monospace',
} as const;

/**
 * Symmetric 11-point geometric Canadian Maple Leaf path inside viewBox="0 0 100 100"
 */
export const MAPLE_LEAF_SVG_PATH =
  "M 50 6 L 57 20 L 68 15 L 63 37 L 75 33 L 77 41 L 92 40 L 83 55 L 88 62 L 61 67 L 63 75 L 52.5 72 L 53.5 94 L 46.5 94 L 47.5 72 L 37 75 L 39 67 L 12 62 L 17 55 L 8 40 L 23 41 L 25 33 L 37 37 L 32 15 L 43 20 Z";

export function tonePalette(tone: AccentTone): {
  main: string;
  soft: string;
  glow: string;
} {
  switch (tone) {
    case "crimson":
      return {
        main: COLORS.crimson,
        soft: COLORS.crimsonSoft,
        glow: COLORS.crimsonGlow,
      };
    case "cyan":
      return {
        main: COLORS.cyan,
        soft: COLORS.cyanSoft,
        glow: COLORS.cyanGlow,
      };
    case "amber":
      return {
        main: COLORS.amber,
        soft: COLORS.amberSoft,
        glow: COLORS.amberGlow,
      };
    case "emerald":
      return {
        main: COLORS.emerald,
        soft: COLORS.emeraldSoft,
        glow: COLORS.emeraldGlow,
      };
  }
}

export function formatInt(value: number | undefined | null): string {
  const safe = Number.isFinite(value) ? Math.round(value as number) : 0;
  return safe.toLocaleString("en-US");
}

export function truncateText(
  raw: string | undefined | null,
  maxChars = 220
): string {
  const clean = (raw ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  const sliced = clean.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > Math.floor(maxChars * 0.65)) {
    return `${sliced.slice(0, lastSpace)}…`;
  }
  return `${sliced}…`;
}

export interface HighlightedExcerpt {
  before: string;
  match: string;
  after: string;
}

/**
 * Windows a statutory quote around the highlighted phrase so that even 400+ char
 * statutory excerpts stay within ~maxChars without ever clipping the highlighted token.
 */
export function excerptAroundHighlight(
  rawQuote: string | undefined | null,
  rawHighlight: string | undefined | null,
  maxChars = 225
): HighlightedExcerpt {
  const quote = (rawQuote ?? "").replace(/\s+/g, " ").trim();
  const highlight = (rawHighlight ?? "").replace(/\s+/g, " ").trim();

  if (!quote) {
    return { before: "", match: "", after: "" };
  }
  if (!highlight) {
    return { before: truncateText(quote, maxChars), match: "", after: "" };
  }

  const idx = quote.toLowerCase().indexOf(highlight.toLowerCase());
  if (idx === -1) {
    return { before: truncateText(quote, maxChars), match: "", after: "" };
  }

  const matchEnd = idx + highlight.length;
  if (quote.length <= maxChars) {
    return {
      before: quote.slice(0, idx),
      match: quote.slice(idx, matchEnd),
      after: quote.slice(matchEnd),
    };
  }

  const remaining = Math.max(24, maxChars - highlight.length);
  let start = Math.max(0, idx - Math.floor(remaining / 2));
  let end = Math.min(quote.length, start + maxChars);
  if (end - start < maxChars) {
    start = Math.max(0, end - maxChars);
  }
  start = Math.min(start, idx);
  end = Math.max(end, matchEnd);

  const prefix = start > 0 ? "…" : "";
  const suffix = end < quote.length ? "…" : "";

  return {
    before: `${prefix}${quote.slice(start, idx)}`,
    match: quote.slice(idx, matchEnd),
    after: `${quote.slice(matchEnd, end)}${suffix}`,
  };
}
