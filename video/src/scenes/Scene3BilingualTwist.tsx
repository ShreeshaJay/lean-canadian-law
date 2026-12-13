import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  COLORS,
  FONTS,
  MAPLE_LEAF_SVG_PATH,
  excerptAroundHighlight,
  formatInt,
  truncateText,
} from "../theme";
import type { AuditFindings, BilingualMismatchItem } from "../types";

export interface Scene3BilingualTwistProps {
  findings: AuditFindings;
}

const FALLBACK_BILINGUAL: BilingualMismatchItem = {
  actEn: "Consolidated Federal Statute (EN)",
  actFr: "Loi fédérale codifiée (FR)",
  chapter: "Const. Act, 1982, s. 18",
  section: "s. 12(2)",
  mismatchType: "Numeric / Structural Divergence",
  enQuote: "...within 30 days after the day on which notice is served...",
  enHighlight: "30 days",
  frQuote: "...dans les 60 jours suivant la signification de l'avis...",
  frHighlight: "60 jours",
  impact:
    "Both versions are equally authoritative constitutional law—yet compile to incompatible deadlines.",
  leanTheorem: "CaAudit.bilingual_rule_conflict",
  leanSnippet:
    "theorem bilingual_rule_conflict : enRule.deadlineDays ≠ frRule.deadlineDays := by decide",
};

export const Scene3BilingualTwist: React.FC<Scene3BilingualTwistProps> = ({
  findings,
}) => {
  const frame = useCurrentFrame(); // 0..1079
  const { fps } = useVideoConfig();

  const faultTotals = findings.faultTotals;
  const semanticCount = faultTotals?.bilingualSemanticMismatches ?? 27;
  const structuralCount = faultTotals?.structuralDivergences ?? 13;
  const totalDivergences = semanticCount + structuralCount;

  // SUB-BEAT 3A: Constitutional Callout Card (frames 0..299, 5.0s)
  if (frame < 300) {
    const cardSpring = spring({
      frame,
      fps,
      config: { damping: 16, stiffness: 145, mass: 0.9 },
    });
    const exitAlpha = interpolate(frame, [280, 300], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    return (
      <AbsoluteFill style={{ opacity: Math.min(cardSpring, exitAlpha) }}>
        <div
          style={{
            position: "absolute",
            top: 94,
            bottom: 140,
            left: 56,
            right: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONTS.sans,
          }}
        >
          <div
            style={{
              width: 1460,
              borderRadius: 28,
              background:
                "linear-gradient(145deg, rgba(18, 24, 42, 0.96) 0%, rgba(11, 15, 28, 0.98) 100%)",
              border: `1.5px solid rgba(255, 46, 76, 0.55)`,
              boxShadow: `0 30px 75px rgba(0, 0, 0, 0.7), 0 0 60px rgba(255, 46, 76, 0.18)`,
              padding: "52px 72px",
              transform: `scale(${0.95 + 0.05 * cardSpring})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: 26,
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Top Bilingual Crest */}
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <span
                style={{
                  padding: "7px 16px",
                  borderRadius: 999,
                  background: COLORS.crimsonSoft,
                  border: `1px solid ${COLORS.crimson}`,
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#FF8FA0",
                  letterSpacing: "0.08em",
                }}
              >
                ENGLISH VERSION
              </span>

              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 18,
                  background: "rgba(255, 46, 76, 0.16)",
                  border: `1.5px solid ${COLORS.crimson}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: `0 0 28px rgba(255, 46, 76, 0.35)`,
                }}
              >
                <svg width="36" height="36" viewBox="0 0 100 100">
                  <path d={MAPLE_LEAF_SVG_PATH} fill={COLORS.crimson} />
                </svg>
              </div>

              <span
                style={{
                  padding: "7px 16px",
                  borderRadius: 999,
                  background: COLORS.cyanSoft,
                  border: `1px solid ${COLORS.cyan}`,
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 800,
                  color: COLORS.cyan,
                  letterSpacing: "0.08em",
                }}
              >
                VERSION FRANÇAISE
              </span>
            </div>

            {/* Constitutional Citation */}
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: "0.14em",
                color: COLORS.amber,
                textTransform: "uppercase",
              }}
            >
              CONSTITUTION ACT, 1982 — SECTION 18 • LOI CONSTITUTIONNELLE DE 1982
            </div>

            {/* Bold Quote */}
            <div
              style={{
                fontSize: 48,
                fontWeight: 800,
                lineHeight: 1.22,
                letterSpacing: "-0.02em",
                color: COLORS.textPrimary,
                maxWidth: 1220,
              }}
            >
              “English and French versions of Canadian statutes are{" "}
              <span
                style={{
                  color: COLORS.crimson,
                  textShadow: `0 0 32px rgba(255, 46, 76, 0.45)`,
                  borderBottom: `4px solid ${COLORS.crimson}`,
                }}
              >
                EQUALLY AUTHORITATIVE LAW
              </span>
              .”
            </div>

            <div
              style={{
                fontSize: 21,
                color: COLORS.textSecondary,
                maxWidth: 1020,
                lineHeight: 1.45,
              }}
            >
              Neither language is a translation of the other. When English and
              French compile to different logical predicates, federal law
              simultaneously commands two incompatible rules.
            </div>

            {/* Divergence Totals Pill Strip */}
            <div
              style={{
                marginTop: 8,
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "14px 28px",
                borderRadius: 16,
                background: "rgba(6, 8, 15, 0.85)",
                border: `1px solid ${COLORS.borderStrong}`,
                fontFamily: FONTS.mono,
              }}
            >
              <span
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: COLORS.amber,
                }}
              >
                {formatInt(totalDivergences)} DIVERGENCES FLAGGED
              </span>
              <span style={{ color: COLORS.textDim }}>|</span>
              <span style={{ fontSize: 14.5, color: COLORS.textSecondary }}>
                <strong style={{ color: COLORS.crimson }}>
                  {formatInt(semanticCount)}
                </strong>{" "}
                Deontic Modal Asymmetries (s. 11)
              </span>
              <span style={{ color: COLORS.textDim }}>•</span>
              <span style={{ fontSize: 14.5, color: COLORS.textSecondary }}>
                <strong style={{ color: COLORS.cyan }}>
                  {formatInt(structuralCount)}
                </strong>{" "}
                Structural AST Divergences
              </span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // SUB-BEAT 3B/3C: Split-Screen Bilingual Diff (localFrame 300..1259 => subFrame 0..959, 16.0s)
  const subFrame = frame - 300;
  const rawBilingual =
    findings.featuredBilingual && findings.featuredBilingual.length > 0
      ? findings.featuredBilingual
      : [FALLBACK_BILINGUAL];
  const items = rawBilingual.slice(0, 2);
  const hasTwo = items.length >= 2;
  const singleDuration = hasTwo ? 480 : 960;
  const caseIdx = hasTwo && subFrame >= 480 ? 1 : 0;
  const caseFrame = hasTwo && caseIdx === 1 ? subFrame - 480 : subFrame;
  const current = items[caseIdx] ?? FALLBACK_BILINGUAL;
  const isRailwayPipeCase =
    current.chapter.includes("1171") ||
    current.enHighlight.includes("1/4-inch");

  const caseEnter = spring({
    frame: caseFrame,
    fps,
    config: { damping: 17, stiffness: 160, mass: 0.85 },
  });
  const caseExit = interpolate(
    caseFrame,
    [singleDuration - 18, singleDuration],
    [1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const highlightPulse = 0.7 + 0.3 * Math.sin(caseFrame / 8);
  const proofPop = spring({
    frame: Math.max(0, caseFrame - 45),
    fps,
    config: { damping: 15, stiffness: 185, mass: 0.8 },
  });

  const enParts = excerptAroundHighlight(
    current.enQuote,
    current.enHighlight,
    225
  );
  const frParts = excerptAroundHighlight(
    current.frQuote,
    current.frHighlight,
    225
  );

  return (
    <AbsoluteFill style={{ opacity: Math.min(caseEnter, caseExit) }}>
      <div
        style={{
          position: "absolute",
          top: 90,
          bottom: 138,
          left: 56,
          right: 56,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 18,
          fontFamily: FONTS.sans,
        }}
      >
        {/* Top Case Header Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 22px",
            borderRadius: 14,
            background: COLORS.bgCard,
            border: `1px solid ${COLORS.borderStrong}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: 8,
                background: COLORS.crimsonSoft,
                border: `1px solid ${COLORS.crimson}`,
                fontFamily: FONTS.mono,
                fontSize: 12.5,
                fontWeight: 800,
                color: "#FF8FA0",
                letterSpacing: "0.07em",
              }}
            >
              BILINGUAL DIFF 0{caseIdx + 1} / 0{items.length}
            </span>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: 8,
                background: COLORS.amberSoft,
                border: `1px solid ${COLORS.amber}`,
                fontFamily: FONTS.mono,
                fontSize: 12.5,
                fontWeight: 700,
                color: COLORS.amber,
                letterSpacing: "0.05em",
              }}
            >
              {truncateText(current.mismatchType, 48).toUpperCase()}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            <span style={{ color: COLORS.textSecondary }}>
              {truncateText(current.chapter, 38)}
            </span>
            <span style={{ color: COLORS.textDim }}>•</span>
            <span
              style={{
                padding: "4px 11px",
                borderRadius: 7,
                background: "rgba(255, 255, 255, 0.08)",
                color: COLORS.textPrimary,
              }}
            >
              {truncateText(current.section, 28)}
            </span>
          </div>
        </div>

        {/* Center 16:9 Split-Screen EN vs FR Diff */}
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: isRailwayPipeCase
              ? "1fr 138px 1fr"
              : "1fr 94px 1fr",
            alignItems: "stretch",
            minHeight: 0,
          }}
        >
          {/* LEFT PANE: ENGLISH — EQUALLY BINDING */}
          <div
            style={{
              background: COLORS.bgCard,
              border: `1.5px solid rgba(255, 46, 76, 0.55)`,
              borderTop: `5px solid ${COLORS.crimson}`,
              borderRadius: 20,
              padding: "24px 28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52), 0 0 30px rgba(255, 46, 76, 0.12)`,
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    padding: "5px 12px",
                    borderRadius: 7,
                    background: COLORS.crimsonSoft,
                    border: `1px solid ${COLORS.crimson}`,
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    color: "#FF8FA0",
                  }}
                >
                  ENGLISH — EQUALLY BINDING
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.textMuted,
                  }}
                >
                  {truncateText(current.section, 24)}
                </span>
              </div>

              <div
                style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: COLORS.textPrimary,
                  lineHeight: 1.22,
                  letterSpacing: "-0.015em",
                }}
              >
                {truncateText(current.actEn, 68)}
              </div>
            </div>

            {/* Statutory Excerpt with Glowing Crimson/Amber Highlight Pill */}
            <div
              style={{
                padding: "20px 22px",
                borderRadius: 14,
                background: COLORS.bgCode,
                border: `1px solid ${COLORS.borderSubtle}`,
                borderLeft: `4px solid ${COLORS.crimson}`,
                fontSize: 21,
                lineHeight: 1.55,
                color: COLORS.textSecondary,
              }}
            >
              “{enParts.before}
              {enParts.match ? (
                <span
                  style={{
                    display: "inline-block",
                    padding: "2px 12px",
                    margin: "0 3px",
                    borderRadius: 9,
                    background: "rgba(255, 46, 76, 0.28)",
                    border: `2px solid ${COLORS.crimson}`,
                    color: "#FFFFFF",
                    fontWeight: 800,
                    boxShadow: `0 0 ${18 + 10 * highlightPulse}px rgba(255, 46, 76, 0.55)`,
                  }}
                >
                  {enParts.match}
                </span>
              ) : null}
              {enParts.after}”
            </div>

            {/* Extracted Formal Token Box */}
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                background: "rgba(255, 46, 76, 0.11)",
                border: `1px solid rgba(255, 46, 76, 0.4)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONTS.mono,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.textMuted,
                  letterSpacing: "0.06em",
                }}
              >
                EXTRACTED EN RULE
              </span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: 7,
                  background: COLORS.crimson,
                  color: "#FFFFFF",
                  fontSize: 14.5,
                  fontWeight: 800,
                }}
              >
                {truncateText(current.enHighlight, 44)}
              </span>
            </div>
          </div>

          {/* CENTER BRIDGE: Glowing ≠ Emblem + 1:1 Scale Pipe Cross-Section Infographic */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              position: "relative",
              padding: "0 6px",
            }}
          >
            <div
              style={{
                width: 2,
                flex: 1,
                background:
                  "linear-gradient(180deg, transparent, rgba(255,255,255,0.18), transparent)",
              }}
            />

            {isRailwayPipeCase ? (
              <div
                style={{
                  width: 122,
                  padding: "12px 8px",
                  borderRadius: 16,
                  background: "#0B0F1D",
                  border: `1.5px solid ${COLORS.amber}`,
                  boxShadow: `0 0 28px rgba(245, 158, 11, 0.35)`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  fontFamily: FONTS.mono,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: COLORS.amber,
                    letterSpacing: "0.06em",
                  }}
                >
                  1:1 PIPE SCALE
                </div>
                <svg width="96" height="74" viewBox="0 0 96 74">
                  {/* EN 0.25" pipe (radius 6px) */}
                  <circle
                    cx={20}
                    cy={38}
                    r={6}
                    fill="rgba(255, 46, 76, 0.35)"
                    stroke={COLORS.crimson}
                    strokeWidth={2}
                  />
                  {/* FR 1.25" pipe (radius 30px — exact 5x diameter!) */}
                  <circle
                    cx={63}
                    cy={38}
                    r={29}
                    fill="rgba(56, 189, 248, 0.22)"
                    stroke={COLORS.cyan}
                    strokeWidth={2.5}
                  />
                  <circle
                    cx={63}
                    cy={38}
                    r={22}
                    fill="#0B0F1D"
                    stroke="rgba(56, 189, 248, 0.45)"
                    strokeWidth={1}
                  />
                </svg>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    width: "100%",
                    fontSize: 10,
                    fontWeight: 800,
                  }}
                >
                  <span style={{ color: "#FF9AA8" }}>0.25″</span>
                  <span style={{ color: COLORS.amber }}>≠</span>
                  <span style={{ color: COLORS.cyan }}>1.25″</span>
                </div>
                <div
                  style={{
                    fontSize: 9.5,
                    color: COLORS.textSecondary,
                    fontWeight: 700,
                  }}
                >
                  25× AREA LOSS
                </div>
              </div>
            ) : (
              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: "50%",
                  background: "#0B0F1D",
                  border: `2.5px solid ${COLORS.amber}`,
                  boxShadow: `0 0 28px rgba(245, 158, 11, 0.48)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONTS.mono,
                  fontSize: 32,
                  fontWeight: 900,
                  color: COLORS.amber,
                  flexShrink: 0,
                }}
              >
                ≠
              </div>
            )}

            <div
              style={{
                width: 2,
                flex: 1,
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.18), transparent)",
              }}
            />
          </div>

          {/* RIGHT PANE: FRANÇAIS — FORCE DE LOI ÉGALE */}
          <div
            style={{
              background: COLORS.bgCard,
              border: `1.5px solid rgba(56, 189, 248, 0.55)`,
              borderTop: `5px solid ${COLORS.cyan}`,
              borderRadius: 20,
              padding: "24px 28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52), 0 0 30px rgba(56, 189, 248, 0.12)`,
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    padding: "5px 12px",
                    borderRadius: 7,
                    background: COLORS.cyanSoft,
                    border: `1px solid ${COLORS.cyan}`,
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    color: COLORS.cyan,
                  }}
                >
                  FRANÇAIS — FORCE DE LOI ÉGALE
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.textMuted,
                  }}
                >
                  {truncateText(current.section, 24)}
                </span>
              </div>

              <div
                style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: COLORS.textPrimary,
                  lineHeight: 1.22,
                  letterSpacing: "-0.015em",
                }}
              >
                {truncateText(current.actFr, 68)}
              </div>
            </div>

            {/* French Excerpt with Glowing Cyan/Amber Highlight Pill */}
            <div
              style={{
                padding: "20px 22px",
                borderRadius: 14,
                background: COLORS.bgCode,
                border: `1px solid ${COLORS.borderSubtle}`,
                borderLeft: `4px solid ${COLORS.cyan}`,
                fontSize: 21,
                lineHeight: 1.55,
                color: COLORS.textSecondary,
              }}
            >
              « {frParts.before}
              {frParts.match ? (
                <span
                  style={{
                    display: "inline-block",
                    padding: "2px 12px",
                    margin: "0 3px",
                    borderRadius: 9,
                    background: "rgba(56, 189, 248, 0.25)",
                    border: `2px solid ${COLORS.cyan}`,
                    color: "#FFFFFF",
                    fontWeight: 800,
                    boxShadow: `0 0 ${18 + 10 * highlightPulse}px rgba(56, 189, 248, 0.55)`,
                  }}
                >
                  {frParts.match}
                </span>
              ) : null}
              {frParts.after} »
            </div>

            {/* Extracted Formal Token Box */}
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                background: "rgba(56, 189, 248, 0.11)",
                border: `1px solid rgba(56, 189, 248, 0.4)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONTS.mono,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.textMuted,
                  letterSpacing: "0.06em",
                }}
              >
                RÈGLE EXTRAITE FR
              </span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: 7,
                  background: COLORS.cyan,
                  color: "#04101C",
                  fontSize: 14.5,
                  fontWeight: 800,
                }}
              >
                {truncateText(current.frHighlight, 44)}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Span: Lean 4 Kernel Proof Strip */}
        <div
          style={{
            borderRadius: 18,
            background: "#080C17",
            border: `1.5px solid ${COLORS.amber}`,
            boxShadow: `0 16px 40px rgba(0, 0, 0, 0.6), 0 0 26px rgba(245, 158, 11, 0.16)`,
            padding: "18px 26px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            transform: `translateY(${interpolate(proofPop, [0, 1], [14, 0])}px)`,
            opacity: interpolate(proofPop, [0, 1], [0.25, 1]),
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 7,
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15.5,
                fontWeight: 700,
                color: COLORS.cyan,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              <span style={{ color: COLORS.crimson }}>∀ </span>
              {truncateText(current.leanSnippet, 125)}
            </div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: COLORS.textPrimary,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {truncateText(current.impact, 148)}
            </div>
          </div>

          <div
            style={{
              flexShrink: 0,
              padding: "12px 20px",
              borderRadius: 12,
              background: "rgba(255, 46, 76, 0.18)",
              border: `1.5px solid ${COLORS.crimson}`,
              boxShadow: `0 0 22px rgba(255, 46, 76, 0.30)`,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 3,
              fontFamily: FONTS.mono,
            }}
          >
            <div
              style={{
                fontSize: 14.5,
                fontWeight: 800,
                color: "#FFFFFF",
                letterSpacing: "0.04em",
              }}
            >
              ✗ INCOMPATIBLE RULES PROVED (by decide)
            </div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                color: COLORS.emerald,
              }}
            >
              {truncateText(current.leanTheorem, 46)} • 0 AXIOMS
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
