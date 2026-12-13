import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  ACT_RANGES,
  COLORS,
  FONTS,
  MAPLE_LEAF_SVG_PATH,
  formatInt,
} from "../theme";
import type { AuditFindings } from "../types";

export interface TopHudProps {
  findings: AuditFindings;
}

export const TopHud: React.FC<TopHudProps> = ({ findings }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const leanVersion = findings.corpus?.leanVersion || "4.23.0";
  const totalSections = findings.corpus?.totalSections ?? 269084;

  const auditedCount = Math.round(
    interpolate(frame, [0, 680], [0, totalSections], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

  const pulse = 0.65 + 0.35 * Math.sin(frame / 10);
  const progressPct = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [0, 100],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const secondsElapsed = (frame / fps).toFixed(1).padStart(4, "0");

  const acts = [
    ACT_RANGES.act1,
    ACT_RANGES.act2,
    ACT_RANGES.act3,
    ACT_RANGES.act4,
  ];

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 74,
        background: "rgba(8, 12, 22, 0.90)",
        borderBottom: `1px solid ${COLORS.borderSubtle}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 48px",
        zIndex: 50,
        fontFamily: FONTS.sans,
        boxSizing: "border-box",
      }}
    >
      {/* Left: Maple Leaf + Kernel Title */}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 9,
            background: COLORS.crimsonSoft,
            border: `1px solid rgba(255, 46, 76, 0.45)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 0 16px rgba(255, 46, 76, 0.25)`,
          }}
        >
          <svg width="22" height="22" viewBox="0 0 100 100">
            <path d={MAPLE_LEAF_SVG_PATH} fill={COLORS.crimson} />
          </svg>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: COLORS.textPrimary,
            }}
          >
            <span>LEAN {leanVersion} KERNEL</span>
            <span style={{ color: COLORS.textDim }}>•</span>
            <span style={{ color: COLORS.cyan }}>
              CANADIAN FEDERAL STATUTE AUDIT
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontFamily: FONTS.mono,
              fontSize: 11,
              color: COLORS.textMuted,
              letterSpacing: "0.05em",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: COLORS.emerald,
                opacity: pulse,
                boxShadow: `0 0 8px ${COLORS.emerald}`,
                display: "inline-block",
              }}
            />
            <span>
              BUILT ON RICHARDSONDX/LEAN-CANADIAN-LAW (MIT) • 0 AXIOMS
            </span>
          </div>
        </div>
      </div>

      {/* Center: 4-Act Progress Pills */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {acts.map((act, idx) => {
          const isActive = frame >= act.start && frame < act.end;
          const isPast = frame >= act.end;
          return (
            <div
              key={act.label}
              style={{
                padding: "6px 13px",
                borderRadius: 7,
                fontFamily: FONTS.mono,
                fontSize: 11.5,
                fontWeight: isActive ? 700 : 600,
                letterSpacing: "0.05em",
                color: isActive
                  ? COLORS.textPrimary
                  : isPast
                  ? COLORS.textSecondary
                  : COLORS.textDim,
                background: isActive
                  ? idx === 2
                    ? COLORS.crimsonSoft
                    : COLORS.cyanSoft
                  : "rgba(255, 255, 255, 0.03)",
                border: `1px solid ${
                  isActive
                    ? idx === 2
                      ? COLORS.crimson
                      : COLORS.cyan
                    : "rgba(255, 255, 255, 0.07)"
                }`,
                boxShadow: isActive
                  ? `0 0 14px ${
                      idx === 2
                        ? "rgba(255, 46, 76, 0.22)"
                        : "rgba(56, 189, 248, 0.22)"
                    }`
                  : "none",
              }}
            >
              {act.label}
            </div>
          );
        })}
      </div>

      {/* Right: Live Section Counter & Timecode */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          fontFamily: FONTS.mono,
        }}
      >
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: 10.5,
              color: COLORS.textMuted,
              letterSpacing: "0.08em",
            }}
          >
            SECTIONS AUDITED
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: COLORS.emerald,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatInt(auditedCount)}{" "}
            <span style={{ color: COLORS.textDim, fontSize: 12 }}>
              / {formatInt(totalSections)}
            </span>
          </div>
        </div>

        <div
          style={{
            height: 28,
            width: 1,
            background: COLORS.borderSubtle,
          }}
        />

        <div
          style={{
            padding: "5px 10px",
            borderRadius: 6,
            background: "rgba(255, 255, 255, 0.04)",
            border: `1px solid ${COLORS.borderSubtle}`,
            fontSize: 12,
            fontWeight: 600,
            color: COLORS.textSecondary,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {secondsElapsed}s / {(durationInFrames / fps).toFixed(1)}s
        </div>
      </div>

      {/* Continuous Bottom Progress Track */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 2.5,
          background: "rgba(255, 255, 255, 0.06)",
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: "100%",
            background: `linear-gradient(90deg, ${COLORS.cyan} 0%, ${COLORS.crimson} 65%, ${COLORS.emerald} 100%)`,
            boxShadow: `0 0 10px ${COLORS.cyan}`,
          }}
        />
      </div>
    </div>
  );
};
