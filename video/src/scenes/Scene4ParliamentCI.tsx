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
  formatInt,
  tonePalette,
  truncateText,
} from "../theme";
import type { AccentTone, AuditFindings, RepealCallSite } from "../types";

export interface Scene4ParliamentCIProps {
  findings: AuditFindings;
}

const FALLBACK_CALL_SITES: RepealCallSite[] = [
  { section: "s. 117", citations: 8, citingAlsoAmended: true },
  { section: "s. 152", citations: 2, citingAlsoAmended: true },
  { section: "s. 160.1", citations: 2, citingAlsoAmended: true },
  { section: "s. 164", citations: 2, citingAlsoAmended: true },
  { section: "s. 6", citations: 1, citingAlsoAmended: true },
];

export const Scene4ParliamentCI: React.FC<Scene4ParliamentCIProps> = ({
  findings,
}) => {
  const frame = useCurrentFrame(); // 0..1199 (4200..5400)
  const { fps } = useVideoConfig();

  const bill = findings.parliamentBillCheck;
  const corpus = findings.corpus;
  const faultTotals = findings.faultTotals;
  const attr = findings.attribution;

  const billCode = bill?.bill || "Bill C-43 (45-1)";
  const billTitle = bill?.title || "Budget 2026 Implementation Act, No. 1";
  const billStage = bill?.stage || "First Reading — Nov 26, 2026";
  const clausesEncoded = bill?.clausesEncoded ?? 71;
  const amendmentOps = bill?.amendmentOps ?? 276;
  const targetAct =
    bill?.targetAct || "Income Tax Act (R.S.C., 1985, c. 1 (5th Supp.))";
  const repealedSection = bill?.repealedSection || "s. 122.72";
  const l2Refs = bill?.l2InsertedRefsChecked ?? 128;
  const orphanedCount = bill?.orphanedCitationsFound ?? 15;
  const l4Checked = bill?.l4DefRefsChecked ?? 43;
  const l4Flagged = bill?.l4CrossClauseFlagged ?? 10;
  const leanFile = bill?.leanFile || "Bills/C43.lean";
  const leanTheorem = bill?.leanTheorem || "CaLaw.Bills.l3_repeal_impact";

  const callSites =
    bill?.repealCallSites && bill.repealCallSites.length > 0
      ? bill.repealCallSites.slice(0, 5)
      : FALLBACK_CALL_SITES;

  // =========================================================================
  // SUB-BEAT 4A: GitHub-PR CI Pipeline + Repeal-Impact Fan-Out Graph (0..719)
  // =========================================================================
  if (frame < 720) {
    const cardEnter = spring({
      frame,
      fps,
      config: { damping: 17, stiffness: 150, mass: 0.85 },
    });
    const exitAlpha = interpolate(frame, [700, 720], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const checks: Array<{
      id: string;
      appearAt: number;
      resolveAt: number;
      status: "pass" | "warn";
      title: string;
      detail: string;
      meta: string;
    }> = [
      {
        id: "L1",
        appearAt: 18,
        resolveAt: 64,
        status: "pass",
        title: `L1 Target Anchors Resolve (${formatInt(amendmentOps)} ops • 0 errors)`,
        detail:
          "Every amended section & subdivision anchor exists in consolidated Income Tax Act AST",
        meta: "kernel ok",
      },
      {
        id: "L2",
        appearAt: 76,
        resolveAt: 130,
        status: "pass",
        title: `L2 ${formatInt(l2Refs)} Inserted Cross-References Typecheck (0 errors)`,
        detail:
          "Every newly enacted internal & inter-statute reference resolves cleanly",
        meta: "kernel ok",
      },
      {
        id: "L3",
        appearAt: 144,
        resolveAt: 205,
        status: "warn",
        title: `L3 Staged Repeal-Impact (${repealedSection}): ${formatInt(
          orphanedCount
        )} downstream call sites surfaced`,
        detail: `Clause 49 winds down ${repealedSection}; maps all ${formatInt(
          orphanedCount
        )} citations across ${callSites.length} ITA sections for coordinated review`,
        meta: `∀ ${leanTheorem}`,
      },
      {
        id: "L4",
        appearAt: 218,
        resolveAt: 278,
        status: "warn",
        title: `L4 Inserted Definition Links: ${formatInt(
          l4Checked
        )} checked • ${formatInt(l4Flagged)} cross-clause terms flagged`,
        detail:
          "Flags terms defined in companion clauses or pending schedules before enactment",
        meta: "scope flag",
      },
    ];

    const gateTriggered = frame >= 210;
    const gatePop = gateTriggered
      ? spring({
          frame: frame - 210,
          fps,
          config: { damping: 15, stiffness: 180, mass: 0.8 },
        })
      : 0;

    return (
      <AbsoluteFill style={{ opacity: Math.min(cardEnter, exitAlpha) }}>
        <div
          style={{
            position: "absolute",
            top: 92,
            bottom: 140,
            left: 56,
            right: 56,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            fontFamily: FONTS.sans,
          }}
        >
          {/* Section Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  background: COLORS.emeraldSoft,
                  border: `1px solid ${COLORS.emerald}`,
                  fontFamily: FONTS.mono,
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: COLORS.emerald,
                  letterSpacing: "0.08em",
                }}
              >
                ACT IV • CONTINUOUS INTEGRATION FOR PARLIAMENT
              </span>
              <span
                style={{
                  fontSize: 33,
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: COLORS.textPrimary,
                }}
              >
                Linting Live Parliamentary Bills{" "}
                <span style={{ color: COLORS.cyan }}>Before Royal Assent</span>
              </span>
            </div>

            <div
              style={{
                padding: "8px 16px",
                borderRadius: 10,
                background: COLORS.bgCard,
                border: `1px solid ${COLORS.borderStrong}`,
                fontFamily: FONTS.mono,
                fontSize: 12.5,
                color: COLORS.textSecondary,
              }}
            >
              <span style={{ color: COLORS.cyan }}>lake env lean</span>{" "}
              {truncateText(leanFile, 28)} •{" "}
              <span style={{ color: COLORS.textMuted }}>Unit F5</span>
            </div>
          </div>

          {/* Main GitHub-PR / CI Pipeline Card */}
          <div
            style={{
              flex: 1,
              marginTop: 14,
              borderRadius: 22,
              background: COLORS.bgCard,
              border: `1.5px solid ${
                gateTriggered ? COLORS.amber : COLORS.borderStrong
              }`,
              boxShadow: gateTriggered
                ? `0 26px 60px rgba(0, 0, 0, 0.65), 0 0 36px rgba(245, 158, 11, 0.16)`
                : `0 26px 60px rgba(0, 0, 0, 0.65)`,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
            }}
          >
            {/* PR Header Banner */}
            <div
              style={{
                padding: "18px 28px",
                background: "#0B101E",
                borderBottom: `1px solid ${COLORS.borderSubtle}`,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <span
                    style={{
                      padding: "5px 12px",
                      borderRadius: 999,
                      background: "rgba(16, 185, 129, 0.18)",
                      border: `1px solid ${COLORS.emerald}`,
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      fontWeight: 800,
                      color: COLORS.emerald,
                    }}
                  >
                    ⑂ OPEN BILL PR
                  </span>
                  <span
                    style={{
                      fontSize: 25,
                      fontWeight: 800,
                      color: COLORS.textPrimary,
                      letterSpacing: "-0.015em",
                    }}
                  >
                    {truncateText(`${billCode} — ${billTitle}`, 76)}
                  </span>
                </div>

                <span
                  style={{
                    padding: "5px 13px",
                    borderRadius: 8,
                    background: "rgba(255, 255, 255, 0.06)",
                    border: `1px solid ${COLORS.borderSubtle}`,
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 700,
                    color: COLORS.textSecondary,
                  }}
                >
                  {truncateText(billStage, 38)}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ color: COLORS.cyan, fontWeight: 700 }}>
                    {formatInt(clausesEncoded)} clauses →{" "}
                    {formatInt(amendmentOps)} formal amendment ops
                  </span>
                  <span style={{ color: COLORS.textDim }}>applied to</span>
                  <span
                    style={{
                      padding: "2px 10px",
                      borderRadius: 6,
                      background: "rgba(56, 189, 248, 0.12)",
                      color: COLORS.textPrimary,
                      fontWeight: 700,
                    }}
                  >
                    {truncateText(targetAct, 54)}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: COLORS.emerald, fontWeight: 700 }}>
                    +s. 262.1
                  </span>
                  <span
                    style={{
                      color: COLORS.amber,
                      fontWeight: 700,
                      marginLeft: 6,
                      marginRight: 6,
                    }}
                  >
                    −{repealedSection} (staged)
                  </span>
                  {[0, 1, 2, 3, 4].map((sq) => (
                    <span
                      key={sq}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2.5,
                        background: sq < 4 ? COLORS.emerald : COLORS.amber,
                        display: "inline-block",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 2-Column Body: Left 4 CI Rows + Right Repeal-Impact Call-Site Graph */}
            <div
              style={{
                flex: 1,
                padding: "16px 28px",
                display: "flex",
                gap: 24,
                minHeight: 0,
              }}
            >
              {/* LEFT: 4 CI Check Rows */}
              <div
                style={{
                  width: 1030,
                  flexShrink: 0,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                {checks.map((chk) => {
                  if (frame < chk.appearAt) {
                    return (
                      <div
                        key={chk.id}
                        style={{
                          flex: 1,
                          borderRadius: 12,
                          border: `1px dashed rgba(255,255,255,0.08)`,
                          background: "rgba(255,255,255,0.015)",
                        }}
                      />
                    );
                  }

                  const rowEnter = spring({
                    frame: frame - chk.appearAt,
                    fps,
                    config: { damping: 17, stiffness: 170, mass: 0.8 },
                  });
                  const isResolved = frame >= chk.resolveAt;
                  const isWarn = isResolved && chk.status === "warn";
                  const isPass = isResolved && chk.status === "pass";

                  const borderColor = isWarn
                    ? COLORS.amber
                    : isPass
                    ? "rgba(16, 185, 129, 0.55)"
                    : COLORS.cyan;
                  const bgColor = isWarn
                    ? "rgba(245, 158, 11, 0.11)"
                    : isPass
                    ? "rgba(16, 185, 129, 0.08)"
                    : "rgba(56, 189, 248, 0.08)";

                  return (
                    <div
                      key={chk.id}
                      style={{
                        flex: 1,
                        borderRadius: 13,
                        background: bgColor,
                        border: `1.5px solid ${borderColor}`,
                        padding: "10px 18px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 16,
                        opacity: rowEnter,
                        transform: `translateX(${interpolate(
                          rowEnter,
                          [0, 1],
                          [-16, 0]
                        )}px)`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 14,
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            background: isWarn
                              ? COLORS.amber
                              : isPass
                              ? COLORS.emerald
                              : COLORS.cyanSoft,
                            color: isWarn || isPass ? "#050912" : COLORS.cyan,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontFamily: FONTS.mono,
                            fontSize: 18,
                            fontWeight: 900,
                            flexShrink: 0,
                          }}
                        >
                          {!isResolved ? "⟳" : isWarn ? "⚑" : "✓"}
                        </div>

                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 3,
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              fontSize: 17.5,
                              fontWeight: 800,
                              color: isWarn ? "#FDE68A" : COLORS.textPrimary,
                            }}
                          >
                            {!isResolved
                              ? `Running ${chk.id} Lean 4 kernel check...`
                              : chk.title}
                          </div>
                          <div
                            style={{
                              fontSize: 13.5,
                              color: COLORS.textSecondary,
                            }}
                          >
                            {chk.detail}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          flexShrink: 0,
                          padding: "5px 11px",
                          borderRadius: 8,
                          background: "rgba(6, 8, 15, 0.78)",
                          border: `1px solid ${borderColor}`,
                          fontFamily: FONTS.mono,
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: isWarn
                            ? COLORS.amber
                            : isPass
                            ? COLORS.emerald
                            : COLORS.cyan,
                        }}
                      >
                        {!isResolved ? "CHECKING..." : chk.meta}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* RIGHT: Repeal-Impact Call-Site Fan-Out Infographic */}
              <div
                style={{
                  flex: 1,
                  borderRadius: 15,
                  background: COLORS.bgCode,
                  border: `1px solid ${
                    gateTriggered ? COLORS.amber : COLORS.borderSubtle
                  }`,
                  padding: "14px 18px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontFamily: FONTS.mono,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 800,
                      color: COLORS.amber,
                      letterSpacing: "0.06em",
                    }}
                  >
                    L3 CALL-SITE IMPACT GRAPH ({repealedSection})
                  </span>
                  <span style={{ fontSize: 11, color: COLORS.emerald }}>
                    COORDINATED CHECK
                  </span>
                </div>

                <svg
                  width="100%"
                  height="275"
                  viewBox="0 0 660 275"
                  style={{ display: "block" }}
                >
                  {/* Source Repealed Provision Node on Left */}
                  <g transform="translate(18, 96)">
                    <rect
                      width={190}
                      height={82}
                      rx={12}
                      fill="rgba(245, 158, 11, 0.16)"
                      stroke={COLORS.amber}
                      strokeWidth={2}
                    />
                    <text
                      x={95}
                      y={28}
                      textAnchor="middle"
                      fill={COLORS.amber}
                      fontSize="11"
                      fontWeight="800"
                      fontFamily={FONTS.mono}
                    >
                      CLAUSE 49(3) REPEAL
                    </text>
                    <text
                      x={95}
                      y={51}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="18"
                      fontWeight="900"
                      fontFamily={FONTS.mono}
                    >
                      ITA {repealedSection}
                    </text>
                    <text
                      x={95}
                      y={69}
                      textAnchor="middle"
                      fill={COLORS.textSecondary}
                      fontSize="10.5"
                      fontFamily={FONTS.mono}
                    >
                      CWB Advance Payments
                    </text>
                  </g>

                  {/* Fan-Out Edges + 5 Downstream Citing ITA Sections on Right */}
                  {callSites.map((cs, idx) => {
                    const yTarget = 26 + idx * 52;
                    const fanSpring = spring({
                      frame: Math.max(0, frame - (205 + idx * 9)),
                      fps,
                      config: { damping: 16, stiffness: 160 },
                    });
                    return (
                      <g key={cs.section} opacity={fanSpring}>
                        <path
                          d={`M 208 137 C 285 137, 295 ${yTarget + 18}, 362 ${
                            yTarget + 18
                          }`}
                          fill="none"
                          stroke={COLORS.amber}
                          strokeWidth={Math.min(4.2, 1.4 + cs.citations * 0.35)}
                          strokeDasharray={cs.citations > 2 ? undefined : "5 4"}
                          opacity={0.85}
                        />
                        <g transform={`translate(362, ${yTarget})`}>
                          <rect
                            width={280}
                            height={36}
                            rx={8}
                            fill="#11182B"
                            stroke="rgba(16, 185, 129, 0.55)"
                            strokeWidth={1.3}
                          />
                          <text
                            x={12}
                            y={23}
                            fill="#FFFFFF"
                            fontSize="13"
                            fontWeight="800"
                            fontFamily={FONTS.mono}
                          >
                            ITA {cs.section}
                          </text>
                          <text
                            x={122}
                            y={23}
                            fill={COLORS.amber}
                            fontSize="12"
                            fontWeight="800"
                            fontFamily={FONTS.mono}
                          >
                            ×{cs.citations} refs
                          </text>
                          <text
                            x={268}
                            y={22}
                            textAnchor="end"
                            fill={COLORS.emerald}
                            fontSize="10.5"
                            fontWeight="700"
                            fontFamily={FONTS.mono}
                          >
                            {cs.citingAlsoAmended ? "✓ in C-43" : "check"}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </svg>

                <div
                  style={{
                    fontSize: 12,
                    color: COLORS.textSecondary,
                    lineHeight: 1.35,
                  }}
                >
                  Surfaces all <strong>{formatInt(orphanedCount)}</strong>{" "}
                  downstream call sites automatically—confirming each citing
                  section is also touched by Bill C-43’s staged transition.
                </div>
              </div>
            </div>

            {/* Tightened Lawyer-Proof PR Gate Footer */}
            <div
              style={{
                padding: "14px 28px",
                background: gateTriggered
                  ? "rgba(245, 158, 11, 0.13)"
                  : "#090D18",
                borderTop: `1px solid ${
                  gateTriggered ? COLORS.amber : COLORS.borderSubtle
                }`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONTS.mono,
              }}
            >
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: gateTriggered ? "#FDE68A" : COLORS.textMuted,
                  transform: `scale(${
                    gateTriggered ? 0.99 + 0.01 * gatePop : 1
                  })`,
                }}
              >
                {gateTriggered
                  ? `⚙ AUTOMATED REPEAL-IMPACT GATE: ${formatInt(
                      orphanedCount
                    )} downstream ${repealedSection} call sites & ${formatInt(
                      l4Flagged
                    )} cross-clause def-refs surfaced pre-Assent`
                  : "⟳ Running automated statutory regression suite against consolidated federal corpus..."}
              </div>

              <div
                style={{
                  padding: "6px 15px",
                  borderRadius: 8,
                  background: gateTriggered ? COLORS.amber : COLORS.cyanSoft,
                  color: gateTriggered ? "#06080F" : COLORS.cyan,
                  fontSize: 12,
                  fontWeight: 900,
                  letterSpacing: "0.06em",
                }}
              >
                {gateTriggered
                  ? "IMPACT FLAGGED PRE-ASSENT"
                  : "PIPELINE ACTIVE"}
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // SUB-BEAT 4B: Final Summary Scorecard + Open-Source Credits Slate (720..1199)
  // =========================================================================
  const subFrame = frame - 720;
  const outroEnter = spring({
    frame: subFrame,
    fps,
    config: { damping: 16, stiffness: 145, mass: 0.85 },
  });

  const scorecard: Array<{
    headline: string;
    sub: string;
    tone: AccentTone;
    delay: number;
  }> = [
    {
      headline: `${formatInt(corpus?.totalSections ?? 269084)} Sections`,
      sub: `${formatInt(
        corpus?.instruments ?? 11748
      )} Bilingual Federal Instruments Compiled`,
      tone: "cyan",
      delay: 10,
    },
    {
      headline: "132 Tagged + 11.8k Plaintext",
      sub: "Exact Kernel Faults & 96.7%-Precision Audit",
      tone: "crimson",
      delay: 20,
    },
    {
      headline: "EN ≠ FR Conflicts Proved",
      sub: "Constitution Act, 1982 s. 18 & Modal Diffs",
      tone: "amber",
      delay: 30,
    },
    {
      headline: "Live Bills Linted in Lean 4",
      sub: `${truncateText(billCode, 20)}: ${formatInt(
        orphanedCount
      )} Call Sites Mapped Pre-Assent`,
      tone: "emerald",
      delay: 40,
    },
  ];

  const creditColumns: Array<{
    role: string;
    repo: string;
    author: string;
    tone: AccentTone;
  }> = [
    {
      role: "LEAN 4 CORPUS & BILL C-43 FOUNDATION",
      repo: attr?.upstreamRepo || "github.com/richardsondx/lean-canadian-law",
      author: `${attr?.upstreamAuthor || "Richardson Dackam"} (${
        attr?.upstreamLicense || "MIT License"
      })`,
      tone: "cyan",
    },
    {
      role: "LEGAL FORMALIZATION INSPIRATION",
      repo: attr?.inspirationRepo || "github.com/lexifina/lean-us-law",
      author: `${attr?.inspirationAuthor || "Lexifina"} (US Federal Law in Lean 4)`,
      tone: "amber",
    },
    {
      role: "FORK • CYCLES, BILINGUAL PROOFS & VIDEO",
      repo: attr?.forkRepo || "github.com/ShreeshaJay/lean-canadian-law",
      author: `Lean ${corpus?.leanVersion || "4.23.0"} Kernel • 0 Axioms • LIMS XML`,
      tone: "emerald",
    },
  ];

  return (
    <AbsoluteFill style={{ opacity: outroEnter }}>
      <div
        style={{
          position: "absolute",
          top: 90,
          bottom: 138,
          left: 56,
          right: 56,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          fontFamily: FONTS.sans,
        }}
      >
        {/* Top Crest + Hero Tagline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 14,
                background: COLORS.crimsonSoft,
                border: `1.5px solid ${COLORS.crimson}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 0 24px rgba(255, 46, 76, 0.35)`,
              }}
            >
              <svg width="28" height="28" viewBox="0 0 100 100">
                <path d={MAPLE_LEAF_SVG_PATH} fill={COLORS.crimson} />
              </svg>
            </div>

            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 22,
                fontWeight: 800,
                color: COLORS.textDim,
              }}
            >
              ×
            </span>

            <div
              style={{
                height: 50,
                padding: "0 18px",
                borderRadius: 14,
                background: COLORS.cyanSoft,
                border: `1.5px solid ${COLORS.cyan}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONTS.mono,
                fontSize: 23,
                fontWeight: 900,
                color: COLORS.cyan,
                boxShadow: `0 0 24px rgba(56, 189, 248, 0.30)`,
              }}
            >
              ∀ Lean {corpus?.leanVersion || "4.23.0"}
            </div>
          </div>

          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
              color: COLORS.textPrimary,
              maxWidth: 1450,
            }}
          >
            Treat Legislation Like{" "}
            <span
              style={{
                color: COLORS.cyan,
                textShadow: `0 0 38px rgba(56, 189, 248, 0.45)`,
              }}
            >
              Mission-Critical Code
            </span>
            .
          </div>

          <div
            style={{
              fontSize: 19,
              color: COLORS.textSecondary,
              maxWidth: 1120,
            }}
          >
            Machine-checked statutory integrity across every consolidated Act,
            Regulation, and live Bill in Canada.
          </div>
        </div>

        {/* 4-Card Summary Scorecard Grid */}
        <div
          style={{
            width: "100%",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr",
            gap: 20,
          }}
        >
          {scorecard.map((card) => {
            const cSpring = spring({
              frame: Math.max(0, subFrame - card.delay),
              fps,
              config: { damping: 16, stiffness: 165, mass: 0.8 },
            });
            const pal = tonePalette(card.tone);

            return (
              <div
                key={card.headline}
                style={{
                  borderRadius: 18,
                  background: COLORS.bgCard,
                  border: `1.5px solid ${pal.main}`,
                  borderTop: `4px solid ${pal.main}`,
                  padding: "20px 22px",
                  opacity: cSpring,
                  transform: `translateY(${interpolate(
                    cSpring,
                    [0, 1],
                    [20, 0]
                  )}px)`,
                  boxShadow: `0 18px 42px rgba(0, 0, 0, 0.52), 0 0 22px ${pal.soft}`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 10,
                  minHeight: 168,
                  boxSizing: "border-box",
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: pal.soft,
                    border: `1px solid ${pal.main}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: FONTS.mono,
                    fontSize: 15,
                    fontWeight: 900,
                    color: pal.main,
                  }}
                >
                  ✓
                </div>

                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 800,
                    lineHeight: 1.15,
                    letterSpacing: "-0.02em",
                    color: COLORS.textPrimary,
                  }}
                >
                  {card.headline}
                </div>

                <div
                  style={{
                    fontSize: 14.5,
                    lineHeight: 1.35,
                    color: COLORS.textSecondary,
                    fontWeight: 500,
                  }}
                >
                  {card.sub}
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated 3-Column Open-Source Credits & Attribution Banner */}
        <div
          style={{
            width: "100%",
            borderRadius: 18,
            background: "#0B101F",
            border: `1.5px solid ${COLORS.borderStrong}`,
            padding: "16px 24px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 20,
            boxShadow: `0 16px 38px rgba(0, 0, 0, 0.55)`,
            boxSizing: "border-box",
          }}
        >
          {creditColumns.map((col, idx) => {
            const pal = tonePalette(col.tone);
            const cEnter = spring({
              frame: Math.max(0, subFrame - (48 + idx * 10)),
              fps,
              config: { damping: 17, stiffness: 165 },
            });
            return (
              <div
                key={col.role}
                style={{
                  opacity: cEnter,
                  borderLeft: `3.5px solid ${pal.main}`,
                  paddingLeft: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    color: pal.main,
                  }}
                >
                  {col.role}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 14.5,
                    fontWeight: 800,
                    color: COLORS.textPrimary,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {col.repo}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: COLORS.textSecondary,
                    fontWeight: 600,
                  }}
                >
                  {col.author}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
