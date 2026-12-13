import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS, tonePalette } from "../theme";
import type { AccentTone, CaptionHighlight, CaptionSegment } from "../types";

export interface KineticCaptionProps {
  segments: CaptionSegment[];
}

interface TextChunk {
  text: string;
  tone?: AccentTone;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenizeCaption(
  text: string,
  highlights?: CaptionHighlight[]
): TextChunk[] {
  if (!highlights || highlights.length === 0) {
    return [{ text }];
  }

  const valid = highlights
    .filter((h) => h.phrase && h.phrase.trim().length > 0)
    .sort((a, b) => b.phrase.length - a.phrase.length);

  if (valid.length === 0) {
    return [{ text }];
  }

  const pattern = new RegExp(
    `(${valid.map((h) => escapeRegExp(h.phrase)).join("|")})`,
    "gi"
  );

  const parts = text.split(pattern).filter((part) => part.length > 0);
  return parts.map((part) => {
    const matched = valid.find(
      (h) => h.phrase.toLowerCase() === part.toLowerCase()
    );
    return matched ? { text: part, tone: matched.tone } : { text: part };
  });
}

export const KineticCaption: React.FC<KineticCaptionProps> = ({ segments }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const active = segments.find(
    (seg) => frame >= seg.startFrame && frame < seg.endFrame
  );

  if (!active) {
    return null;
  }

  const localFrame = frame - active.startFrame;
  const remaining = active.endFrame - frame;
  const segDuration = Math.max(1, active.endFrame - active.startFrame);

  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 18, stiffness: 180, mass: 0.8 },
  });

  const exitOpacity = interpolate(remaining, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const opacity = Math.min(enterSpring, exitOpacity);
  const translateY = interpolate(enterSpring, [0, 1], [14, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const barPalette = tonePalette(active.accent ?? "cyan");
  const chunks = tokenizeCaption(active.text, active.highlights);
  const segProgress = interpolate(localFrame, [0, segDuration], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 22,
        left: 56,
        right: 56,
        display: "flex",
        justifyContent: "center",
        zIndex: 60,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: 1580,
          width: "100%",
          background: "rgba(6, 9, 18, 0.94)",
          border: `1.5px solid rgba(255, 255, 255, 0.16)`,
          borderLeft: `5px solid ${barPalette.main}`,
          borderRadius: 16,
          padding: "16px 30px 18px 28px",
          boxShadow: `0 18px 44px rgba(0, 0, 0, 0.72), 0 0 28px ${barPalette.soft}`,
          opacity,
          transform: `translateY(${translateY}px)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 22,
          position: "relative",
          overflow: "hidden",
          fontFamily: FONTS.sans,
          boxSizing: "border-box",
        }}
      >
        {active.speakerTag ? (
          <div
            style={{
              flexShrink: 0,
              padding: "6px 12px",
              borderRadius: 8,
              background: barPalette.soft,
              border: `1px solid ${barPalette.main}`,
              fontFamily: FONTS.mono,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: barPalette.main,
              textTransform: "uppercase",
            }}
          >
            {active.speakerTag}
          </div>
        ) : null}

        <div
          style={{
            flex: 1,
            fontSize: 28,
            fontWeight: 700,
            lineHeight: 1.34,
            letterSpacing: "-0.01em",
            color: COLORS.textPrimary,
            textAlign: active.speakerTag ? "left" : "center",
          }}
        >
          {chunks.map((chunk, idx) => {
            if (!chunk.tone) {
              return <span key={idx}>{chunk.text}</span>;
            }
            const pal = tonePalette(chunk.tone);
            return (
              <span
                key={idx}
                style={{
                  display: "inline-block",
                  padding: "1px 10px",
                  margin: "0 2px",
                  borderRadius: 8,
                  background: pal.soft,
                  border: `1px solid ${pal.main}`,
                  color: "#FFFFFF",
                  boxShadow: `0 0 14px ${pal.soft}`,
                }}
              >
                {chunk.text}
              </span>
            );
          })}
        </div>

        {/* Subtle bottom caption reading-pace bar */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            height: 2.5,
            width: `${segProgress}%`,
            background: barPalette.main,
            opacity: 0.75,
          }}
        />
      </div>
    </div>
  );
};
