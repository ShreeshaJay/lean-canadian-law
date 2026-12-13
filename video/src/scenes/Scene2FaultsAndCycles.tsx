import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { LeanInfoviewCard } from "../components/LeanInfoviewCard";
import {
  COLORS,
  FONTS,
  formatInt,
  tonePalette,
  truncateText,
} from "../theme";
import type {
  AccentTone,
  AuditFindings,
  BrokenLinkItem,
  CycleNode,
  ExternalTaxonomyItem,
  LineageEraBucket,
  SubgraphDefNode,
} from "../types";

export interface Scene2FaultsAndCyclesProps {
  findings: AuditFindings;
}

const FALLBACK_BROKEN_LINKS: BrokenLinkItem[] = [
  {
    act: "National Security and Intelligence Review Agency Act",
    chapter: "N-16.62",
    section: "s. 15.1",
    kind: "Duplicate Section",
    quote:
      "[NSICOP] s. 15.1: The Review Agency may provide... | [Coordination with Privacy Commissioner] s. 15.1: When...",
    detail:
      "Two distinct enacted sections in NSIRA Act carry designation s. 15.1, breaking statutory citation uniqueness.",
    leanTheorem: "CaAudit.duplicate_section_verified",
  },
  {
    act: "Canada-Germany Tax Agreement Act, 1982",
    chapter: "C-5.85",
    section: "s. 7",
    kind: "Dangling Reference",
    quote:
      "any regulation made subject to negative resolution of Parliament within the meaning of section 28.1 of the Interpretation Act...",
    detail:
      "Live provision cites section 28.1 of the Interpretation Act, which is non-existent in Interpretation Act (50 live sections).",
    leanTheorem: "CaAudit.dangling_ref_verified",
  },
  {
    act: "Excise Tax Act",
    chapter: "E-15",
    section: "s. 295",
    kind: "Ghost Act Reference",
    quote:
      "any legal proceedings relating to the administration or enforcement of this Act, the Canada Pension Plan, the Employment Insurance Act, the Unemployment Insurance Act...",
    detail:
      "Live statute in force still cites the repealed Unemployment Insurance Act (absent from all 973 active Consolidated Acts; retained for legacy records).",
    leanTheorem: "CaAudit.ghost_act_ref_verified",
  },
];

const FALLBACK_CYCLE_NODES: CycleNode[] = [
  {
    term: "certified property",
    section: "s. 127(9)",
    excerpt:
      "certified property means any ... of the definition qualified property in this subsection...",
  },
  {
    term: "qualified property",
    section: "s. 127(9)",
    excerpt:
      "qualified property means ... for the purpose of the definition specified percentage;",
  },
  {
    term: "specified percentage",
    section: "s. 127(9)",
    excerpt:
      "specified percentage means ... (d) in respect of certified property...",
  },
];

const FALLBACK_SUBGRAPH: SubgraphDefNode[] = [
  { term: "certified property", section: "s. 127(9)", refs: ["approved project", "qualified property"] },
  { term: "qualified property", section: "s. 127(9)", refs: ["qualified resource property", "specified percentage"] },
  {
    term: "specified percentage",
    section: "s. 127(9)",
    refs: [
      "approved project",
      "certified property",
      "contract payment",
      "eligible apprentice",
      "eligible salary and wages",
      "Gaspé Peninsula",
      "government assistance",
      "non-government assistance",
      "pre-production mining expenditure",
      "qualified expenditure",
      "qualified property",
      "qualified resource property",
    ],
  },
  { term: "investment tax credit", section: "s. 127(9)", refs: ["apprenticeship expenditure", "contract payment", "qualified expenditure", "qualified property", "specified percentage"] },
  { term: "approved project", section: "s. 127(9)", refs: [] },
  { term: "qualified resource property", section: "s. 127(9)", refs: ["specified percentage"] },
  { term: "contract payment", section: "s. 127(9)", refs: [] },
  { term: "eligible apprentice", section: "s. 127(9)", refs: [] },
  { term: "eligible salary and wages", section: "s. 127(9)", refs: ["eligible apprentice", "qualified expenditure"] },
  { term: "Gaspé Peninsula", section: "s. 127(9)", refs: [] },
  { term: "government assistance", section: "s. 127(9)", refs: [] },
  { term: "non-government assistance", section: "s. 127(9)", refs: [] },
  { term: "pre-production mining expenditure", section: "s. 127(9)", refs: [] },
  { term: "qualified expenditure", section: "s. 127(9)", refs: ["second term shared-use-equipment"] },
  { term: "apprenticeship expenditure", section: "s. 127(9)", refs: ["eligible apprentice", "eligible salary and wages"] },
  { term: "flow-through critical mineral mining expenditure", section: "s. 127(9)", refs: ["investment tax credit", "qualified professional engineer or professional geoscientist"] },
  { term: "qualified professional engineer or professional geoscientist", section: "s. 127(9)", refs: ["flow-through critical mineral mining expenditure"] },
  { term: "flow-through mining expenditure", section: "s. 127(9)", refs: ["investment tax credit"] },
  { term: "second term shared-use-equipment", section: "s. 127(9)", refs: [] },
  { term: "consolidated group", section: "s. 127(9)", refs: ["consolidated financial statements"] },
  { term: "consolidated financial statements", section: "s. 127(9)", refs: [] },
];

const FALLBACK_TAXONOMY: ExternalTaxonomyItem[] = [
  { key: "incorporatedStandard", label: "Technical Standards (CSA / ISO)", count: 4757, category: "valid-ext", samplePrecisionPct: 100.0 },
  { key: "gazetteDesign", label: "Canada Gazette Notices", count: 4693, category: "valid-ext", samplePrecisionPct: 100.0 },
  { key: "otherFederalInstrument", label: "Orders & Non-Index Instruments", count: 4322, category: "other-fed", samplePrecisionPct: 55.6 },
  { key: "provincialStatute", label: "Provincial & Territorial Acts", count: 3167, category: "valid-ext", samplePrecisionPct: 90.0 },
  { key: "repealedInstrument", label: "Repealed Federal Acts ('Ghosts')", count: 2566, category: "fault", samplePrecisionPct: 93.8 },
  { key: "federalActByName", label: "Active Acts Missing XML Link", count: 2474, category: "xml-gap", samplePrecisionPct: 100.0 },
  { key: "internationalOrForeign", label: "Treaties & Foreign Statutes", count: 1440, category: "valid-ext", samplePrecisionPct: 100.0 },
  { key: "constDesign", label: "Constitutional Enactments", count: 742, category: "valid-ext", samplePrecisionPct: 100.0 },
  { key: "unclassified", label: "Unclassified External Residue", count: 6376, category: "unclassified", samplePrecisionPct: null },
];

const FALLBACK_LINEAGE_BUCKETS: LineageEraBucket[] = [
  { era: "Pre-2006", faults: 1290 },
  { era: "2006–2010", faults: 860 },
  { era: "2011–2014", faults: 715 },
  { era: "2015–2018", faults: 920 },
  { era: "2019–2022", faults: 1125 },
  { era: "2023–2026", faults: 853 },
];

export const Scene2FaultsAndCycles: React.FC<Scene2FaultsAndCyclesProps> = ({
  findings,
}) => {
  const frame = useCurrentFrame(); // 0..1679
  const { fps } = useVideoConfig();

  const faultTotals = findings.faultTotals;
  const rawLinks = findings.featuredBrokenLinks ?? [];
  const brokenCards: BrokenLinkItem[] = [0, 1, 2].map(
    (i) => rawLinks[i] ?? FALLBACK_BROKEN_LINKS[i]
  );

  const cycle = findings.featuredCycle;
  const rawNodes =
    cycle?.nodes && cycle.nodes.length >= 2
      ? cycle.nodes
      : FALLBACK_CYCLE_NODES;
  const cycleNodes = rawNodes.slice(0, 3);

  const subgraphNodes = useMemo(() => {
    const raw =
      cycle?.subgraphNodes && cycle.subgraphNodes.length >= 6
        ? cycle.subgraphNodes
        : FALLBACK_SUBGRAPH;
    return raw.slice(0, 25);
  }, [cycle]);

  // =========================================================================
  // SUB-BEAT 2A: 3 Kernel-Verified Statutory Fault Cards + Precision Badges (0..539)
  // =========================================================================
  if (frame < 540) {
    const enterAlpha = interpolate(frame, [0, 16], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const exitAlpha = interpolate(frame, [520, 540], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const cardTones: AccentTone[] = ["crimson", "amber", "cyan"];
    const ptPrec = faultTotals?.plaintextPrecisionPct ?? 96.7;
    const repPrec = faultTotals?.repealedPrecisionPct ?? 93.8;

    const summaryBadges: Array<{
      count: string;
      label: string;
      sub: string;
      tone: AccentTone;
    }> = [
      {
        count: formatInt(faultTotals?.provedDanglingTagged ?? 132),
        label: "PROVED XML DANGLING",
        sub: "+ 6 Exact Duplicate s. #s",
        tone: "emerald",
      },
      {
        count: formatInt(faultTotals?.plaintextBrokenRefs ?? 11793),
        label: "PLAINTEXT FAULTS",
        sub: `${ptPrec}% Audited Precision`,
        tone: "crimson",
      },
      {
        count: formatInt(faultTotals?.repealedActRefs ?? 2566),
        label: "REPEALED ACT REFS",
        sub: `${repPrec}% Sample Precision`,
        tone: "amber",
      },
    ];

    return (
      <AbsoluteFill style={{ opacity: Math.min(enterAlpha, exitAlpha) }}>
        <div
          style={{
            position: "absolute",
            top: 94,
            bottom: 140,
            left: 56,
            right: 56,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            fontFamily: FONTS.sans,
          }}
        >
          {/* Top Header + Precision-Calibrated KPI Badges */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 24,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignSelf: "flex-start",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 13px",
                  borderRadius: 999,
                  background: COLORS.crimsonSoft,
                  border: `1px solid ${COLORS.crimson}`,
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "#FF8FA0",
                }}
              >
                <span>✗ ACT II • KERNEL-PROVED STATUTORY DIAGNOSTICS</span>
              </div>
              <div
                style={{
                  fontSize: 46,
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                  color: COLORS.textPrimary,
                  lineHeight: 1.08,
                }}
              >
                Compiler Errors in{" "}
                <span style={{ color: COLORS.crimson }}>Parliament</span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {summaryBadges.map((b) => {
                const pal = tonePalette(b.tone);
                return (
                  <div
                    key={b.label}
                    style={{
                      padding: "10px 18px",
                      borderRadius: 14,
                      background: COLORS.bgCard,
                      border: `1px solid ${pal.main}`,
                      boxShadow: `0 0 22px ${pal.soft}`,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      minWidth: 205,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 27,
                        fontWeight: 800,
                        color: pal.main,
                        lineHeight: 1.05,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {b.count}
                    </div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: "0.06em",
                        color: COLORS.textPrimary,
                        marginTop: 3,
                      }}
                    >
                      {b.label}
                    </div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 10.5,
                        color: COLORS.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {b.sub}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Staggered Diagnostic Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 24,
              height: 610,
            }}
          >
            {brokenCards.map((item, idx) => {
              const delay = 8 + idx * 14;
              const cardSpring = spring({
                frame: Math.max(0, frame - delay),
                fps,
                config: { damping: 17, stiffness: 165, mass: 0.85 },
              });
              const pal = tonePalette(cardTones[idx]);

              return (
                <div
                  key={`${item.act}-${idx}`}
                  style={{
                    background: COLORS.bgCard,
                    border: `1px solid ${COLORS.borderStrong}`,
                    borderTop: `4px solid ${pal.main}`,
                    borderRadius: 20,
                    padding: "24px 26px",
                    opacity: cardSpring,
                    transform: `translateY(${interpolate(
                      cardSpring,
                      [0, 1],
                      [28, 0]
                    )}px)`,
                    boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52), 0 0 24px ${pal.soft}`,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    overflow: "hidden",
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          padding: "5px 10px",
                          borderRadius: 7,
                          background: pal.soft,
                          border: `1px solid ${pal.main}`,
                          fontFamily: FONTS.mono,
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: pal.main,
                          letterSpacing: "0.05em",
                        }}
                      >
                        {truncateText(item.kind, 34).toUpperCase()}
                      </span>
                      <span
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 12,
                          fontWeight: 700,
                          color: COLORS.textDim,
                        }}
                      >
                        WITNESS_0{idx + 1}
                      </span>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: 24,
                          fontWeight: 800,
                          lineHeight: 1.2,
                          color: COLORS.textPrimary,
                          letterSpacing: "-0.015em",
                        }}
                      >
                        {truncateText(item.act, 58)}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 8,
                          marginTop: 10,
                          fontFamily: FONTS.mono,
                          fontSize: 12.5,
                        }}
                      >
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: 6,
                            background: "rgba(255, 255, 255, 0.06)",
                            color: COLORS.textSecondary,
                          }}
                        >
                          {truncateText(item.chapter, 30)}
                        </span>
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: 6,
                            background: pal.soft,
                            color: "#FFFFFF",
                            fontWeight: 700,
                          }}
                        >
                          {truncateText(item.section, 28)}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: 4,
                        padding: "15px 17px",
                        borderRadius: 12,
                        background: COLORS.bgCode,
                        border: `1px solid ${COLORS.borderSubtle}`,
                        borderLeft: `3.5px solid ${pal.main}`,
                        fontSize: 16,
                        lineHeight: 1.48,
                        color: COLORS.textSecondary,
                      }}
                    >
                      “{truncateText(item.quote, 215)}”
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        lineHeight: 1.4,
                        color: COLORS.textPrimary,
                      }}
                    >
                      {truncateText(item.detail, 170)}
                    </div>

                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        background: "rgba(16, 185, 129, 0.09)",
                        border: `1px solid rgba(16, 185, 129, 0.35)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                      }}
                    >
                      <span
                        style={{
                          color: COLORS.cyan,
                          fontWeight: 700,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        ∀ {truncateText(item.leanTheorem, 36)}
                      </span>
                      <span
                        style={{
                          color: COLORS.emerald,
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        ✓ 0 AXIOMS
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // SUB-BEAT 2B: Fault Taxonomy & Parliamentary "Git Blame" Lineage (540..1079)
  // =========================================================================
  if (frame < 1080) {
    const subFrame = frame - 540;
    const enterSpring = spring({
      frame: subFrame,
      fps,
      config: { damping: 17, stiffness: 145, mass: 0.85 },
    });
    const exitAlpha = interpolate(subFrame, [520, 540], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const taxonomy =
      findings.infographics?.externalFaultTaxonomy &&
      findings.infographics.externalFaultTaxonomy.length >= 5
        ? findings.infographics.externalFaultTaxonomy
        : FALLBACK_TAXONOMY;
    const extTotal = findings.infographics?.externalKernelRowsTotal ?? 30537;
    const maxTaxCount = Math.max(1, ...taxonomy.map((t) => t.count));

    const lineage = findings.infographics?.faultLineage;
    const buckets =
      lineage?.buckets && lineage.buckets.some((b) => b.faults > 0)
        ? lineage.buckets
        : FALLBACK_LINEAGE_BUCKETS;
    const maxEraFaults = Math.max(1, ...buckets.map((b) => b.faults));
    const tracedTotal = lineage?.totalTracedRows ?? 5763;
    const attributedPct = lineage?.attributedPct ?? 91.3;
    const verifiedPct = lineage?.verifiedAmendingProvisionPct ?? 14.0;

    return (
      <AbsoluteFill style={{ opacity: Math.min(enterSpring, exitAlpha) }}>
        <div
          style={{
            position: "absolute",
            top: 94,
            bottom: 140,
            left: 56,
            right: 56,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 18,
            fontFamily: FONTS.sans,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignSelf: "flex-start",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 13px",
                  borderRadius: 999,
                  background: COLORS.amberSoft,
                  border: `1px solid ${COLORS.amber}`,
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: COLORS.amber,
                }}
              >
                <span>⑂ ACT II • FAULT TAXONOMY & PARLIAMENTARY “GIT BLAME”</span>
              </div>
              <div
                style={{
                  fontSize: 43,
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                  color: COLORS.textPrimary,
                  lineHeight: 1.08,
                }}
              >
                Separating{" "}
                <span style={{ color: COLORS.emerald }}>Valid External Refs</span>{" "}
                from{" "}
                <span style={{ color: COLORS.crimson }}>True Statutory Debt</span>
              </div>
            </div>

            <div
              style={{
                padding: "10px 18px",
                borderRadius: 12,
                background: COLORS.bgCard,
                border: `1px solid ${COLORS.borderStrong}`,
                fontFamily: FONTS.mono,
                fontSize: 12.5,
                color: COLORS.textSecondary,
              }}
            >
              Units F3 & F4 •{" "}
              <span style={{ color: COLORS.amber, fontWeight: 800 }}>
                {attributedPct}% Faults Traced to Enactment History
              </span>
            </div>
          </div>

          {/* 2-Column Data-Journalism Infographics */}
          <div
            style={{
              flex: 1,
              display: "flex",
              gap: 28,
              minHeight: 0,
            }}
          >
            {/* LEFT: 30,537 External Cross-Reference Classification Funnel */}
            <div
              style={{
                width: 890,
                flexShrink: 0,
                borderRadius: 20,
                background: COLORS.bgCard,
                border: `1px solid ${COLORS.borderStrong}`,
                padding: "22px 26px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52)`,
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
                    fontSize: 13,
                    fontWeight: 800,
                    color: COLORS.cyan,
                    letterSpacing: "0.06em",
                  }}
                >
                  {formatInt(extTotal)} NON-INDEX EXTERNAL REFS — CLASSIFIED BY F3
                </span>
                <span style={{ fontSize: 11.5, color: COLORS.textMuted }}>
                  HAND-AUDITED SAMPLE PRECISION
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-around",
                  marginTop: 8,
                  gap: 6,
                }}
              >
                {taxonomy.map((row, idx) => {
                  const grow = interpolate(
                    subFrame,
                    [10 + idx * 5, 62 + idx * 5],
                    [0, 1],
                    {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: Easing.out(Easing.cubic),
                    }
                  );
                  const barColor =
                    row.category === "fault"
                      ? COLORS.crimson
                      : row.category === "xml-gap"
                      ? COLORS.amber
                      : row.category === "valid-ext"
                      ? COLORS.emerald
                      : row.category === "other-fed"
                      ? COLORS.cyan
                      : "#64748B";

                  return (
                    <div
                      key={row.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 265,
                          flexShrink: 0,
                          fontSize: 13.5,
                          fontWeight:
                            row.category === "fault" || row.category === "xml-gap"
                              ? 800
                              : 600,
                          color:
                            row.category === "fault"
                              ? "#FF9AA8"
                              : COLORS.textPrimary,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {row.label}
                      </div>

                      <div
                        style={{
                          flex: 1,
                          height: 16,
                          borderRadius: 6,
                          background: "rgba(255, 255, 255, 0.05)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${(row.count / maxTaxCount) * 100 * grow}%`,
                            height: "100%",
                            borderRadius: 6,
                            background: barColor,
                            boxShadow:
                              row.category === "fault"
                                ? `0 0 12px ${COLORS.crimson}`
                                : "none",
                          }}
                        />
                      </div>

                      <div
                        style={{
                          width: 68,
                          textAlign: "right",
                          fontFamily: FONTS.mono,
                          fontSize: 13,
                          fontWeight: 800,
                          color: barColor,
                          flexShrink: 0,
                        }}
                      >
                        {formatInt(row.count)}
                      </div>

                      <div
                        style={{
                          width: 66,
                          textAlign: "right",
                          fontFamily: FONTS.mono,
                          fontSize: 11,
                          color: COLORS.textMuted,
                          flexShrink: 0,
                        }}
                      >
                        {row.samplePrecisionPct !== null
                          ? `${row.samplePrecisionPct.toFixed(0)}% ok`
                          : "residue"}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: 8,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: COLORS.bgCode,
                  border: `1px solid ${COLORS.borderSubtle}`,
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: FONTS.mono,
                  fontSize: 11.5,
                  color: COLORS.textSecondary,
                }}
              >
                <span>
                  <span style={{ color: COLORS.emerald }}>■</span> Valid
                  External Law / Standards
                </span>
                <span>
                  <span style={{ color: COLORS.amber }}>■</span> Missing LIMS
                  XML Link (2,474)
                </span>
                <span>
                  <span style={{ color: COLORS.crimson }}>■</span> Repealed
                  Federal Ghosts (2,566)
                </span>
              </div>
            </div>

            {/* RIGHT: Parliamentary "Git Blame" Historical Era Histogram (f4-traced.csv) */}
            <div
              style={{
                flex: 1,
                borderRadius: 20,
                background: COLORS.bgCard,
                border: `1px solid ${COLORS.borderStrong}`,
                padding: "22px 26px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52)`,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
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
                      fontSize: 13,
                      fontWeight: 800,
                      color: COLORS.amber,
                      letterSpacing: "0.06em",
                    }}
                  >
                    PARLIAMENTARY “GIT BLAME” • FAULT LINEAGE BY ERA
                  </span>
                  <span
                    style={{
                      padding: "3px 9px",
                      borderRadius: 6,
                      background: COLORS.amberSoft,
                      color: COLORS.amber,
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    {formatInt(tracedTotal)} KERNEL FAULTS TRACED
                  </span>
                </div>
                <div style={{ fontSize: 14, color: COLORS.textSecondary }}>
                  When citing sections carrying broken internal, external, or
                  definition links were last enacted or amended (`HistoricalNote`
                  XML audit):
                </div>
              </div>

              {/* Vertical Column Histogram */}
              <div
                style={{
                  height: 350,
                  display: "grid",
                  gridTemplateColumns: `repeat(${buckets.length}, 1fr)`,
                  gap: 16,
                  alignItems: "end",
                  padding: "20px 8px 8px 8px",
                  borderBottom: `1px solid ${COLORS.borderStrong}`,
                }}
              >
                {buckets.map((b, idx) => {
                  const colSpring = spring({
                    frame: Math.max(0, subFrame - (16 + idx * 8)),
                    fps,
                    config: { damping: 15, stiffness: 140, mass: 0.85 },
                  });
                  const heightPx = Math.max(
                    24,
                    (b.faults / maxEraFaults) * 265 * colSpring
                  );
                  const isRecent = idx >= buckets.length - 2;
                  const colColor = isRecent ? COLORS.crimson : COLORS.amber;

                  return (
                    <div
                      key={b.era}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 14,
                          fontWeight: 800,
                          color: COLORS.textPrimary,
                          opacity: colSpring,
                        }}
                      >
                        {formatInt(Math.round(b.faults * colSpring))}
                      </span>
                      <div
                        style={{
                          width: "100%",
                          maxWidth: 82,
                          height: heightPx,
                          borderRadius: "10px 10px 3px 3px",
                          background: isRecent
                            ? `linear-gradient(180deg, ${COLORS.crimson} 0%, rgba(255, 46, 76, 0.25) 100%)`
                            : `linear-gradient(180deg, ${COLORS.amber} 0%, rgba(245, 158, 11, 0.22) 100%)`,
                          border: `1.5px solid ${colColor}`,
                          boxShadow: `0 0 18px rgba(0,0,0,0.35)`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Era X-Axis Labels */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${buckets.length}, 1fr)`,
                  gap: 16,
                  textAlign: "center",
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.textSecondary,
                }}
              >
                {buckets.map((b) => (
                  <span key={b.era}>{b.era}</span>
                ))}
              </div>

              {/* Attribution Tier Callout Footer */}
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: 12,
                  background: COLORS.bgCode,
                  border: `1px solid ${COLORS.borderSubtle}`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                }}
              >
                <span style={{ color: COLORS.emerald, fontWeight: 700 }}>
                  ✓ {attributedPct}% Attributed to Enactment / Amending Bill
                </span>
                <span style={{ color: COLORS.cyan }}>
                  Tier A Verified in Annual Statute XML: {verifiedPct}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // SUB-BEAT 2C: Full 25-Node s. 127(9) Knowledge Graph + Lean 4 Infoview (1080..1679)
  // =========================================================================
  const subFrame = frame - 1080;
  const subEnter = spring({
    frame: subFrame,
    fps,
    config: { damping: 18, stiffness: 150, mass: 0.85 },
  });
  const subExit = interpolate(subFrame, [580, 600], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const actTitle = truncateText(cycle?.act || "Income Tax Act", 52);
  const actChapter = truncateText(cycle?.chapter || "I-3.3", 34);
  const cycleCount = faultTotals?.definitionCycles ?? 476;

  const cycleTermSet = new Set(cycleNodes.map((n) => n.term));
  const outerNodes = subgraphNodes.filter((n) => !cycleTermSet.has(n.term));

  // Position 3 core cycle nodes in inner triangle + outer 22 s. 127(9) nodes on 2 orbital rings
  const cx = 425;
  const cy = 224;
  const coreCoords: Array<{ x: number; y: number; term: string }> = [
    { x: cx, y: 92, term: cycleNodes[0]?.term || "certified property" },
    { x: cx + 168, y: 298, term: cycleNodes[1]?.term || "qualified property" },
    { x: cx - 168, y: 298, term: cycleNodes[2]?.term || "specified percentage" },
  ];

  const nodeCoordMap = new Map<string, { x: number; y: number; isCore: boolean }>();
  coreCoords.forEach((c) => {
    nodeCoordMap.set(c.term, { x: c.x, y: c.y, isCore: true });
  });

  outerNodes.forEach((nd, idx) => {
    const ring = idx % 2;
    const rx = ring === 0 ? 295 : 378;
    const ry = ring === 0 ? 158 : 196;
    const angle = (idx / Math.max(1, outerNodes.length)) * Math.PI * 2 - Math.PI / 2;
    nodeCoordMap.set(nd.term, {
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
      isCore: false,
    });
  });

  // Collect all directed edges across the 25-node s. 127(9) definition graph
  const backgroundEdges: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    touchesCore: boolean;
  }> = [];
  subgraphNodes.forEach((src) => {
    const p1 = nodeCoordMap.get(src.term);
    if (!p1) return;
    src.refs.forEach((tgtTerm) => {
      const p2 = nodeCoordMap.get(tgtTerm);
      if (!p2 || src.term === tgtTerm) return;
      // Skip the 3 core cycle edges (drawn brightly on top)
      const isCycleEdge =
        (src.term === coreCoords[0].term && tgtTerm === coreCoords[1].term) ||
        (src.term === coreCoords[1].term && tgtTerm === coreCoords[2].term) ||
        (src.term === coreCoords[2].term && tgtTerm === coreCoords[0].term);
      if (!isCycleEdge) {
        backgroundEdges.push({
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          touchesCore: p1.isCore || p2.isCore,
        });
      }
    });
  });

  const loopProgress = (subFrame * 0.011) % 1;
  const codeLines = [
    "-- CaAudit/FaultsAndCycles.lean (25-node s. 127(9) AST)",
    `-- ${actTitle} (${actChapter}), s. 127(9) Investment Tax Credit`,
    "def featuredCyclePath : List String := [",
    ...cycleNodes.map(
      (n, i) =>
        `  "${truncateText(n.term, 30)}"${i < cycleNodes.length - 1 ? "," : ""}`
    ),
    "]",
  ];

  return (
    <AbsoluteFill style={{ opacity: Math.min(subEnter, subExit) }}>
      <div
        style={{
          position: "absolute",
          top: 94,
          bottom: 140,
          left: 56,
          right: 56,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: FONTS.sans,
        }}
      >
        {/* Header Row */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div
              style={{
                display: "inline-flex",
                alignSelf: "flex-start",
                alignItems: "center",
                gap: 8,
                padding: "6px 13px",
                borderRadius: 999,
                background: COLORS.amberSoft,
                border: `1px solid ${COLORS.amber}`,
                fontFamily: FONTS.mono,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: COLORS.amber,
              }}
            >
              <span>
                ⟳ ACT II • FULL {subgraphNodes.length}-TERM s. 127(9) DEPENDENCY
                NETWORK
              </span>
            </div>
            <div
              style={{
                fontSize: 45,
                fontWeight: 800,
                letterSpacing: "-0.025em",
                color: COLORS.textPrimary,
                lineHeight: 1.08,
              }}
            >
              Circular Statutory{" "}
              <span style={{ color: COLORS.amber }}>Definitions</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                padding: "10px 18px",
                borderRadius: 12,
                background: COLORS.bgCard,
                border: `1px solid ${COLORS.borderStrong}`,
                fontFamily: FONTS.mono,
              }}
            >
              <div style={{ fontSize: 11, color: COLORS.textMuted }}>
                SOURCE SUBSECTION GRAPH
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: COLORS.textPrimary,
                  marginTop: 2,
                }}
              >
                {actTitle}{" "}
                <span style={{ color: COLORS.cyan }}>
                  ({actChapter}, s. 127(9))
                </span>
              </div>
            </div>

            <div
              style={{
                padding: "10px 18px",
                borderRadius: 12,
                background: COLORS.amberSoft,
                border: `1px solid ${COLORS.amber}`,
                fontFamily: FONTS.mono,
              }}
            >
              <div style={{ fontSize: 11, color: COLORS.amber }}>
                CORPUS DEFINITION CYCLES
              </div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: "#FFFFFF",
                  marginTop: 1,
                }}
              >
                {formatInt(cycleCount)} LOOPS PROVED
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Split: Left 25-Node Network + Excerpts | Right VS Code Lean Infoview */}
        <div
          style={{
            display: "flex",
            gap: 28,
            height: 635,
          }}
        >
          {/* LEFT: Full 25-Node s. 127(9) Knowledge Graph + 3 Core Cycle Excerpts */}
          <div
            style={{
              width: 865,
              flexShrink: 0,
              height: "100%",
              borderRadius: 20,
              background: COLORS.bgCard,
              border: `1px solid ${COLORS.borderStrong}`,
              boxShadow: `0 22px 50px rgba(0, 0, 0, 0.55)`,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
            }}
          >
            {/* Upper 468px: Live 25-Node SVG Knowledge Graph */}
            <div style={{ position: "relative", height: 468, width: "100%" }}>
              <svg
                width="865"
                height="468"
                viewBox="0 0 850 455"
                style={{ display: "block" }}
              >
                <defs>
                  <marker
                    id="cycleArrowAmberV2"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="5"
                    orient="auto"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill={COLORS.amber} />
                  </marker>
                  <radialGradient id="cycleCoreGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={COLORS.crimson} stopOpacity="0.20" />
                    <stop offset="65%" stopColor={COLORS.amber} stopOpacity="0.06" />
                    <stop offset="100%" stopColor={COLORS.bgCard} stopOpacity="0" />
                  </radialGradient>
                </defs>

                <circle cx={cx} cy={cy} r={220} fill="url(#cycleCoreGlow)" />

                {/* Background 25-Node s. 127(9) Directed Dependency Web */}
                {backgroundEdges.map((ed, idx) => {
                  const fade = interpolate(
                    subFrame,
                    [4 + (idx % 20) * 2, 34 + (idx % 20) * 2],
                    [0, 1],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                  );
                  return (
                    <line
                      key={idx}
                      x1={ed.x1}
                      y1={ed.y1}
                      x2={ed.x2}
                      y2={ed.y2}
                      stroke={
                        ed.touchesCore
                          ? `rgba(56, 189, 248, ${0.28 * fade})`
                          : `rgba(148, 163, 184, ${0.18 * fade})`
                      }
                      strokeWidth={ed.touchesCore ? 1.25 : 0.9}
                    />
                  );
                })}

                {/* Outer 22 Defined Terms of s. 127(9) */}
                {outerNodes.map((nd, idx) => {
                  const pt = nodeCoordMap.get(nd.term);
                  if (!pt) return null;
                  const pop = spring({
                    frame: Math.max(0, subFrame - (6 + idx * 2)),
                    fps,
                    config: { damping: 16, stiffness: 175 },
                  });
                  const isHub = nd.refs.length >= 3;
                  return (
                    <g
                      key={nd.term}
                      transform={`translate(${pt.x}, ${pt.y}) scale(${pop})`}
                    >
                      <circle
                        r={isHub ? 6 : 4.2}
                        fill={isHub ? COLORS.cyan : "#64748B"}
                        stroke="#FFFFFF"
                        strokeWidth={isHub ? 1.2 : 0.6}
                      />
                      <text
                        x={pt.x >= cx ? 9 : -9}
                        y={3.5}
                        textAnchor={pt.x >= cx ? "start" : "end"}
                        fill={isHub ? COLORS.textSecondary : COLORS.textMuted}
                        fontSize="10"
                        fontFamily={FONTS.mono}
                        fontWeight={isHub ? "700" : "500"}
                      >
                        {truncateText(nd.term, 22)}
                      </text>
                    </g>
                  );
                })}

                {/* Highlighted 3-Node Closed Cycle Edges + Orbiting Signal Packets */}
                {coreCoords.map((pA, i) => {
                  const pB = coreCoords[(i + 1) % coreCoords.length];
                  const mx = (pA.x + pB.x) / 2 + (pA.y - pB.y) * 0.17;
                  const my = (pA.y + pB.y) / 2 + (pB.x - pA.x) * 0.17;
                  const px =
                    (1 - loopProgress) * (1 - loopProgress) * pA.x +
                    2 * (1 - loopProgress) * loopProgress * mx +
                    loopProgress * loopProgress * pB.x;
                  const py =
                    (1 - loopProgress) * (1 - loopProgress) * pA.y +
                    2 * (1 - loopProgress) * loopProgress * my +
                    loopProgress * loopProgress * pB.y;
                  return (
                    <g key={pA.term}>
                      <path
                        d={`M ${pA.x} ${pA.y} Q ${mx} ${my} ${pB.x} ${pB.y}`}
                        fill="none"
                        stroke={i % 2 === 0 ? COLORS.amber : COLORS.crimson}
                        strokeWidth={3.2}
                        strokeDasharray="7 5"
                        markerEnd="url(#cycleArrowAmberV2)"
                      />
                      <circle
                        cx={px}
                        cy={py}
                        r={6}
                        fill={i % 2 === 0 ? COLORS.amber : COLORS.crimson}
                      />
                    </g>
                  );
                })}

                {/* 3 Highlighted Cycle Node Pills */}
                {coreCoords.map((c, idx) => {
                  const accent = idx === 1 ? COLORS.crimson : COLORS.amber;
                  return (
                    <g key={c.term} transform={`translate(${c.x}, ${c.y})`}>
                      <rect
                        x={-110}
                        y={-22}
                        width={220}
                        height={44}
                        rx={11}
                        fill="#11182B"
                        stroke={accent}
                        strokeWidth={2}
                      />
                      <text
                        y={5}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="13.5"
                        fontWeight="800"
                        fontFamily={FONTS.mono}
                      >
                        “{truncateText(c.term, 22)}”
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Center Cycle Badge */}
              <div
                style={{
                  position: "absolute",
                  top: 215,
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  padding: "6px 14px",
                  borderRadius: 999,
                  background: "rgba(6, 8, 15, 0.94)",
                  border: `1.5px solid ${COLORS.crimson}`,
                  boxShadow: `0 0 22px rgba(255, 46, 76, 0.38)`,
                  fontFamily: FONTS.mono,
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: "#FF9AA8",
                  letterSpacing: "0.06em",
                }}
              >
                ⟳ 3-CYCLE INSIDE {subgraphNodes.length} DEFS
              </div>
            </div>

            {/* Bottom 167px Strip: 3 Verbatim s. 127(9) Excerpts */}
            <div
              style={{
                height: 167,
                borderTop: `1px solid ${COLORS.borderSubtle}`,
                background: COLORS.bgCode,
                padding: "12px 16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 12,
                boxSizing: "border-box",
              }}
            >
              {cycleNodes.map((nd, idx) => {
                const accent = idx === 1 ? COLORS.crimson : COLORS.amber;
                const nextTerm = cycleNodes[(idx + 1) % cycleNodes.length].term;
                return (
                  <div
                    key={nd.term}
                    style={{
                      borderRadius: 10,
                      background: "rgba(255, 255, 255, 0.03)",
                      border: `1px solid ${COLORS.borderSubtle}`,
                      borderLeft: `3px solid ${accent}`,
                      padding: "10px 12px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        fontWeight: 800,
                        color: COLORS.textPrimary,
                      }}
                    >
                      {idx + 1}. “{truncateText(nd.term, 22)}”
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        lineHeight: 1.35,
                        color: COLORS.textSecondary,
                      }}
                    >
                      {truncateText(nd.excerpt, 102)}
                    </div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: accent,
                      }}
                    >
                      → cites “{truncateText(nextTerm, 20)}”
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Realistic VS Code + Lean 4 Infoview */}
          <div style={{ flex: 1, height: "100%" }}>
            <LeanInfoviewCard
              fileName="CaAudit/FaultsAndCycles.lean"
              theoremName={
                cycle?.leanTheorem || "CaAudit.definition_cycle_verified"
              }
              codeLines={codeLines}
              leanSnippet={
                cycle?.leanSnippet ||
                "theorem definition_cycle_verified : isValidCycle featuredDefGraph featuredCyclePath = true := by decide"
              }
              localFrame={subFrame}
              verifyAtFrame={165}
              goalStatePending="⊢ isValidCycle featuredDefGraph featuredCyclePath = true"
              goalStateAccomplished="✓ Goals accomplished • 0 axioms • Cycle witness verified (by decide)"
              accentTone="amber"
              height={635}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
