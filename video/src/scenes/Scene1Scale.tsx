import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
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
import type { AccentTone, AuditFindings, TopActStat } from "../types";

export interface Scene1ScaleProps {
  findings: AuditFindings;
}

interface OrbitalNode {
  id: number;
  ring: number;
  baseAngle: number;
  radius: number;
  size: number;
  isFault: boolean;
  label?: string;
}

interface CitationEdge {
  from: number; // -1 means center Constitution hub
  to: number;
  isFaultEdge: boolean;
  pulseOffset: number;
}

const LANDMARK_LABELS: Record<number, string> = {
  2: "Criminal Code (C-46)",
  7: "Income Tax Act (I-3.3)",
  16: "Bank Act (B-1.01)",
  25: "C-5.85 → I-21 s. 28.1 !",
  41: "Excise Tax Act (E-15)",
  54: "NSIRA Act (dup s. 15.1 !)",
  68: "C.R.C., c. 1171 (EN≠FR !)",
  81: "Canada Shipping Act",
};

const FALLBACK_TOP_ACTS: TopActStat[] = [
  { act: "Bank Act", chapter: "B-1.01", liveSections: 1218, definitions: 152 },
  { act: "Criminal Code", chapter: "C-46", liveSections: 1094, definitions: 245 },
  { act: "Insurance Companies Act", chapter: "I-11.8", liveSections: 1086, definitions: 128 },
  { act: "Income Tax Act", chapter: "I-3.3", liveSections: 762, definitions: 1180 },
  { act: "Trust and Loan Companies Act", chapter: "T-19.8", liveSections: 618, definitions: 94 },
  { act: "Excise Tax Act", chapter: "E-15", liveSections: 584, definitions: 312 },
  { act: "Cooperative Credit Associations Act", chapter: "C-41.01", liveSections: 536, definitions: 86 },
  { act: "Canada Shipping Act, 2001", chapter: "S-10.01", liveSections: 342, definitions: 114 },
];

export const Scene1Scale: React.FC<Scene1ScaleProps> = ({ findings }) => {
  const frame = useCurrentFrame(); // 0..1259
  const { fps } = useVideoConfig();

  const corpus = findings.corpus;
  const attr = findings.attribution;
  const totalCrossRefs =
    (corpus?.taggedCrossRefs ?? 186888) +
    (corpus?.plaintextCitations ?? 366678);

  // Precompute 90 deterministic nodes across 4 concentric orbital rings
  const { nodes, edges } = useMemo(() => {
    const ringCounts = [12, 20, 26, 32];
    const ringRadii = [112, 182, 250, 316];
    const builtNodes: OrbitalNode[] = [];

    let idx = 0;
    for (let r = 0; r < ringCounts.length; r++) {
      const count = ringCounts[r];
      const baseRad = ringRadii[r];
      for (let k = 0; k < count; k++) {
        const jitter = ((idx * 37) % 11) - 5;
        const angleOffset = r * 0.41;
        const baseAngle = (k / count) * Math.PI * 2 + angleOffset;
        const isFault =
          idx === 25 ||
          idx === 54 ||
          idx === 68 ||
          (idx % 6 === 1 &&
            r >= 1 &&
            builtNodes.filter((n) => n.isFault).length < 16);
        builtNodes.push({
          id: idx,
          ring: r,
          baseAngle,
          radius: baseRad + jitter * 1.4,
          size: LANDMARK_LABELS[idx] ? 6.2 : r === 0 ? 5.0 : 3.8,
          isFault,
          label: LANDMARK_LABELS[idx],
        });
        idx++;
      }
    }

    const builtEdges: CitationEdge[] = [];
    for (let i = 0; i < 12; i++) {
      builtEdges.push({
        from: -1,
        to: i,
        isFaultEdge: false,
        pulseOffset: (i * 0.17) % 1,
      });
    }
    for (let i = 0; i < builtNodes.length; i++) {
      const targetA = (i * 7 + 13) % builtNodes.length;
      if (targetA !== i) {
        const fault = builtNodes[i].isFault || builtNodes[targetA].isFault;
        builtEdges.push({
          from: i,
          to: targetA,
          isFaultEdge: fault && i % 2 === 0,
          pulseOffset: ((i * 29) % 100) / 100,
        });
      }
      if (i % 2 === 0) {
        const targetB = (i + 15) % builtNodes.length;
        builtEdges.push({
          from: i,
          to: targetB,
          isFaultEdge: builtNodes[i].isFault && builtNodes[targetB].isFault,
          pulseOffset: ((i * 53) % 100) / 100,
        });
      }
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, []);

  // =========================================================================
  // SUB-BEAT 1A: Hook + 2x2 Rolling KPIs + 90-Node Citation Galaxy (0..659)
  // =========================================================================
  if (frame < 660) {
    const exitOpacity = interpolate(frame, [640, 660], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const titleSpring = spring({
      frame,
      fps,
      config: { damping: 18, stiffness: 130, mass: 0.9 },
    });

    const faultPhase = interpolate(frame, [360, 415], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const faultPulse = 0.55 + 0.45 * Math.sin(frame / 6);

    const cx = 445;
    const cy = 396;

    const nodePositions = nodes.map((n) => {
      const dir = n.ring % 2 === 0 ? 1 : -0.75;
      const angle = n.baseAngle + frame * 0.00075 * dir;
      return {
        x: cx + Math.cos(angle) * n.radius,
        y: cy + Math.sin(angle) * n.radius,
      };
    });

    const kpiCards: Array<{
      value: number;
      label: string;
      sublabel: string;
      tone: AccentTone;
      delay: number;
    }> = [
      {
        value: corpus?.instruments ?? 11748,
        label: "FEDERAL INSTRUMENTS",
        sublabel: `${formatInt(corpus?.actsPerLang ?? 973)} Acts • ${formatInt(
          corpus?.regulationsPerLang ?? 4901
        )} Regs (EN + FR)`,
        tone: "cyan",
        delay: 18,
      },
      {
        value: corpus?.totalSections ?? 269084,
        label: "STATUTORY SECTIONS",
        sublabel: `${formatInt(
          corpus?.subdivisions ?? 972401
        )} Subdivisions Formalized`,
        tone: "emerald",
        delay: 34,
      },
      {
        value: totalCrossRefs,
        label: "CROSS-REFERENCES",
        sublabel: `${formatInt(
          corpus?.taggedCrossRefs ?? 186888
        )} XML + ${formatInt(corpus?.plaintextCitations ?? 366678)} Plaintext`,
        tone: "amber",
        delay: 50,
      },
      {
        value: corpus?.leanShards ?? 125,
        label: "LEAN 4 KERNEL SHARDS",
        sublabel: `Lean v${corpus?.leanVersion || "4.23.0"} • Zero Axioms`,
        tone: "crimson",
        delay: 66,
      },
    ];

    return (
      <AbsoluteFill style={{ opacity: exitOpacity }}>
        <div
          style={{
            position: "absolute",
            top: 94,
            bottom: 140,
            left: 56,
            right: 56,
            display: "flex",
            gap: 36,
            fontFamily: FONTS.sans,
            boxSizing: "border-box",
          }}
        >
          {/* LEFT COLUMN: Headline + Credit Pill + 2x2 Rolling KPI Grid */}
          <div
            style={{
              width: 855,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                opacity: titleSpring,
                transform: `translateY(${interpolate(
                  titleSpring,
                  [0, 1],
                  [24, 0]
                )}px)`,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "6px 14px",
                    borderRadius: 999,
                    background: COLORS.crimsonSoft,
                    border: `1px solid rgba(255, 46, 76, 0.45)`,
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#FF8598",
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 100 100">
                    <path d={MAPLE_LEAF_SVG_PATH} fill={COLORS.crimson} />
                  </svg>
                  <span>LAW AS FORMAL MATHEMATICS</span>
                </div>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 13px",
                    borderRadius: 999,
                    background: COLORS.cyanSoft,
                    border: `1px solid rgba(56, 189, 248, 0.45)`,
                    fontFamily: FONTS.mono,
                    fontSize: 11.5,
                    fontWeight: 700,
                    letterSpacing: "0.05em",
                    color: COLORS.cyan,
                  }}
                >
                  <span>
                    ⑂ {attr?.upstreamRepo || "github.com/richardsondx/lean-canadian-law"}
                  </span>
                </div>
              </div>

              <div
                style={{
                  fontSize: 58,
                  fontWeight: 800,
                  lineHeight: 1.07,
                  letterSpacing: "-0.03em",
                  color: COLORS.textPrimary,
                }}
              >
                Canadian Federal Law,
                <br />
                Compiled into{" "}
                <span
                  style={{
                    color: COLORS.cyan,
                    textShadow: `0 0 32px rgba(56, 189, 248, 0.42)`,
                  }}
                >
                  Lean 4
                </span>
                .
              </div>

              <div
                style={{
                  fontSize: 20,
                  lineHeight: 1.46,
                  color: COLORS.textSecondary,
                  maxWidth: 820,
                }}
              >
                Every consolidated federal Act, Regulation, and Constitutional
                provision—in both{" "}
                <strong style={{ color: COLORS.textPrimary }}>English</strong> and{" "}
                <strong style={{ color: COLORS.textPrimary }}>French</strong>
                —parsed from official Justice Canada XML into machine-checked
                structures (building on Richardson Dackam’s open-source corpus).
              </div>
            </div>

            {/* 2x2 KPI Cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 18,
              }}
            >
              {kpiCards.map((card) => {
                const cardSpring = spring({
                  frame: Math.max(0, frame - card.delay),
                  fps,
                  config: { damping: 17, stiffness: 145, mass: 0.85 },
                });
                const countProgress = interpolate(
                  frame,
                  [card.delay, card.delay + 155],
                  [0, 1],
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.out(Easing.cubic),
                  }
                );
                const displayValue = Math.round(card.value * countProgress);
                const pal = tonePalette(card.tone);

                return (
                  <div
                    key={card.label}
                    style={{
                      background: COLORS.bgCard,
                      border: `1px solid ${COLORS.borderSubtle}`,
                      borderTop: `3px solid ${pal.main}`,
                      borderRadius: 18,
                      padding: "20px 24px",
                      opacity: cardSpring,
                      transform: `translateY(${interpolate(
                        cardSpring,
                        [0, 1],
                        [22, 0]
                      )}px)`,
                      boxShadow: `0 16px 38px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255,255,255,0.05)`,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 9,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: "0.09em",
                        color: pal.main,
                      }}
                    >
                      {card.label}
                    </div>

                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 45,
                        fontWeight: 800,
                        letterSpacing: "-0.02em",
                        color: COLORS.textPrimary,
                        fontVariantNumeric: "tabular-nums",
                        lineHeight: 1.05,
                      }}
                    >
                      {formatInt(displayValue)}
                    </div>

                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 500,
                        color: COLORS.textMuted,
                      }}
                    >
                      {card.sublabel}
                    </div>

                    <div
                      style={{
                        height: 4,
                        width: "100%",
                        borderRadius: 2,
                        background: "rgba(255, 255, 255, 0.06)",
                        overflow: "hidden",
                        marginTop: 2,
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${countProgress * 100}%`,
                          background: pal.main,
                          boxShadow: `0 0 10px ${pal.main}`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Glowing 90-Node Statutory Constellation SVG */}
          <div
            style={{
              flex: 1,
              background: COLORS.bgCard,
              border: `1px solid ${
                faultPhase > 0.4
                  ? "rgba(255, 46, 76, 0.35)"
                  : COLORS.borderSubtle
              }`,
              borderRadius: 22,
              position: "relative",
              overflow: "hidden",
              boxShadow: `0 24px 55px rgba(0, 0, 0, 0.55)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 18,
                left: 22,
                right: 22,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                zIndex: 10,
                fontFamily: FONTS.mono,
              }}
            >
              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  background: "rgba(6, 8, 15, 0.82)",
                  border: `1px solid ${COLORS.borderSubtle}`,
                  fontSize: 11.5,
                  color: COLORS.cyan,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                }}
              >
                STATUTORY CITATION GRAPH • 90 CORE CLUSTERS
              </div>

              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  background:
                    faultPhase > 0.1
                      ? "rgba(255, 46, 76, 0.18)"
                      : "rgba(16, 185, 129, 0.14)",
                  border: `1px solid ${
                    faultPhase > 0.1 ? COLORS.crimson : COLORS.emerald
                  }`,
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: faultPhase > 0.1 ? COLORS.crimson : COLORS.emerald,
                  letterSpacing: "0.06em",
                }}
              >
                {faultPhase > 0.1
                  ? "⚠ KERNEL SCAN: STRUCTURAL FAULTS DETECTED"
                  : "✓ PARSING XML AST & CITATION EDGES"}
              </div>
            </div>

            <svg
              width="100%"
              height="100%"
              viewBox="0 0 890 790"
              style={{ display: "block" }}
            >
              <defs>
                <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={COLORS.cyan} stopOpacity="0.28" />
                  <stop
                    offset="55%"
                    stopColor={COLORS.crimson}
                    stopOpacity="0.08"
                  />
                  <stop offset="100%" stopColor={COLORS.bgCard} stopOpacity="0" />
                </radialGradient>
              </defs>

              <circle cx={cx} cy={cy} r={355} fill="url(#hubGlow)" />

              {[112, 182, 250, 316].map((rad, rIdx) => (
                <circle
                  key={rad}
                  cx={cx}
                  cy={cy}
                  r={rad}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.12)"
                  strokeWidth={1}
                  strokeDasharray={rIdx % 2 === 0 ? "4 6" : "2 8"}
                />
              ))}

              {edges.map((edge, eIdx) => {
                const appearFrame = 12 + (eIdx % 55) * 3;
                const edgeAlpha = interpolate(
                  frame,
                  [appearFrame, appearFrame + 32],
                  [0, 1],
                  {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }
                );
                if (edgeAlpha <= 0.01) {
                  return null;
                }

                const p1 =
                  edge.from === -1 ? { x: cx, y: cy } : nodePositions[edge.from];
                const p2 = nodePositions[edge.to];

                const showFault = edge.isFaultEdge && faultPhase > 0.05;
                const strokeColor = showFault
                  ? `rgba(255, 46, 76, ${0.22 + 0.52 * faultPhase * faultPulse})`
                  : `rgba(56, 189, 248, ${0.18 * edgeAlpha})`;

                const showPacket = eIdx % 4 === 0;
                const t = (frame * 0.0085 + edge.pulseOffset) % 1;
                const px = p1.x + (p2.x - p1.x) * t;
                const py = p1.y + (p2.y - p1.y) * t;

                return (
                  <g key={eIdx}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={strokeColor}
                      strokeWidth={showFault ? 1.8 : 1.05}
                    />
                    {showPacket ? (
                      <circle
                        cx={px}
                        cy={py}
                        r={showFault ? 2.8 : 2.1}
                        fill={showFault ? COLORS.crimson : COLORS.cyan}
                        opacity={edgeAlpha * 0.9}
                      />
                    ) : null}
                  </g>
                );
              })}

              {nodes.map((node, nIdx) => {
                const pos = nodePositions[nIdx];
                const nodeAppear = spring({
                  frame: Math.max(
                    0,
                    frame - (8 + node.ring * 14 + (nIdx % 12) * 2)
                  ),
                  fps,
                  config: { damping: 16, stiffness: 180 },
                });

                const isFlashingFault = node.isFault && faultPhase > 0.05;
                const fill = isFlashingFault
                  ? COLORS.crimson
                  : node.ring === 0
                  ? COLORS.emerald
                  : COLORS.cyan;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y}) scale(${nodeAppear})`}
                  >
                    {isFlashingFault ? (
                      <circle
                        r={node.size + 6 + 5 * faultPulse}
                        fill="none"
                        stroke={COLORS.crimson}
                        strokeWidth={1.5}
                        opacity={0.75 * faultPhase}
                      />
                    ) : null}
                    <circle
                      r={node.size + 3}
                      fill={fill}
                      opacity={isFlashingFault ? 0.35 : 0.18}
                    />
                    <circle
                      r={node.size}
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth={node.label ? 1.3 : 0.5}
                    />
                    {node.label ? (
                      <g transform={`translate(${pos.x > cx ? 11 : -11}, 4)`}>
                        <text
                          textAnchor={pos.x > cx ? "start" : "end"}
                          fill={
                            isFlashingFault ? "#FF9AA8" : COLORS.textSecondary
                          }
                          fontSize="11.5"
                          fontWeight="700"
                          fontFamily={FONTS.mono}
                        >
                          {node.label}
                        </text>
                      </g>
                    ) : null}
                  </g>
                );
              })}

              <g transform={`translate(${cx}, ${cy})`}>
                <circle
                  r={54}
                  fill="#0B1020"
                  stroke={COLORS.crimson}
                  strokeWidth={2.2}
                />
                <circle
                  r={46}
                  fill="rgba(255, 46, 76, 0.12)"
                  stroke="rgba(255, 255, 255, 0.18)"
                  strokeWidth={1}
                />
                <g transform="translate(-16, -27) scale(0.32)">
                  <path d={MAPLE_LEAF_SVG_PATH} fill={COLORS.crimson} />
                </g>
                <text
                  y={13}
                  textAnchor="middle"
                  fill={COLORS.textPrimary}
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily={FONTS.mono}
                  letterSpacing="0.06em"
                >
                  CONSTITUTION
                </text>
                <text
                  y={26}
                  textAnchor="middle"
                  fill={COLORS.cyan}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily={FONTS.mono}
                >
                  1867 & 1982
                </text>
              </g>
            </svg>

            <div
              style={{
                position: "absolute",
                bottom: 16,
                left: 22,
                right: 22,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 14px",
                borderRadius: 10,
                background: "rgba(6, 8, 15, 0.84)",
                border: `1px solid ${COLORS.borderSubtle}`,
                fontFamily: FONTS.mono,
                fontSize: 11.5,
                color: COLORS.textMuted,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span>
                  <span style={{ color: COLORS.crimson }}>●</span>{" "}
                  Constitutional Core ({corpus?.constitutionSections ?? 224} s.)
                </span>
                <span>
                  <span style={{ color: COLORS.cyan }}>●</span> Validated
                  Citations
                </span>
                <span>
                  <span style={{ color: COLORS.crimson }}>◎</span> Broken /
                  Cyclic Faults
                </span>
              </div>
              <span style={{ color: COLORS.textSecondary, fontWeight: 700 }}>
                {formatInt(totalCrossRefs)} EDGES CHECKED
              </span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // SUB-BEAT 1B: Macro Corpus Treemap & Top 8 Largest Statutes (660..1259)
  // =========================================================================
  const subFrame = frame - 660;
  const beatEnter = spring({
    frame: subFrame,
    fps,
    config: { damping: 17, stiffness: 145, mass: 0.85 },
  });
  const beatExit = interpolate(subFrame, [580, 600], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const liveSecs = corpus?.liveSections ?? 230345;
  const tombSecs = corpus?.repealedPlaceholders ?? 38739;
  const totalSecs = corpus?.totalSections ?? 269084;
  const livePct = ((liveSecs / Math.max(1, totalSecs)) * 100).toFixed(1);
  const tombPct = ((tombSecs / Math.max(1, totalSecs)) * 100).toFixed(1);

  const refBd = findings.infographics?.referenceBreakdown ?? {
    externalTagged: 125328,
    internalTagged: 49037,
    definitionTagged: 12334,
    crossActTagged: 189,
    plaintextResolved: 252916,
    plaintextDynamic: 101969,
    plaintextBroken: 11793,
  };

  const refSegments: Array<{
    label: string;
    count: number;
    color: string;
  }> = [
    {
      label: "Plaintext Resolved",
      count: refBd.plaintextResolved,
      color: COLORS.emerald,
    },
    {
      label: "External XML Links",
      count: refBd.externalTagged,
      color: COLORS.cyan,
    },
    {
      label: "Dynamic / Scoped",
      count: refBd.plaintextDynamic,
      color: "#6366F1",
    },
    {
      label: "Internal & Def XML",
      count:
        refBd.internalTagged + refBd.definitionTagged + refBd.crossActTagged,
      color: "#0EA5E9",
    },
    {
      label: "Broken Plaintext",
      count: refBd.plaintextBroken,
      color: COLORS.crimson,
    },
  ];
  const refSum = Math.max(
    1,
    refSegments.reduce((acc, s) => acc + s.count, 0)
  );

  const topActs =
    findings.infographics?.topLargestActs &&
    findings.infographics.topLargestActs.length >= 5
      ? findings.infographics.topLargestActs.slice(0, 8)
      : FALLBACK_TOP_ACTS;
  const maxActSecs = Math.max(1, ...topActs.map((a) => a.liveSections));

  return (
    <AbsoluteFill style={{ opacity: Math.min(beatEnter, beatExit) }}>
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
        {/* Top Header */}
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
                background: COLORS.cyanSoft,
                border: `1px solid ${COLORS.cyan}`,
                fontFamily: FONTS.mono,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: COLORS.cyan,
              }}
            >
              <span>▣ ACT I • CORPUS ARCHITECTURE & PROPORTIONAL SCALE</span>
            </div>
            <div
              style={{
                fontSize: 44,
                fontWeight: 800,
                letterSpacing: "-0.025em",
                color: COLORS.textPrimary,
                lineHeight: 1.08,
              }}
            >
              Anatomy of{" "}
              <span style={{ color: COLORS.cyan }}>
                {formatInt(totalSecs)} Federal Sections
              </span>{" "}
              &{" "}
              <span style={{ color: COLORS.emerald }}>
                {formatInt(totalCrossRefs)} Citations
              </span>
            </div>
          </div>

          <div
            style={{
              padding: "10px 18px",
              borderRadius: 12,
              background: COLORS.bgCard,
              border: `1px solid ${COLORS.borderStrong}`,
              fontFamily: FONTS.mono,
              fontSize: 13,
              color: COLORS.textSecondary,
            }}
          >
            <span style={{ color: COLORS.emerald, fontWeight: 800 }}>
              125 Shards
            </span>{" "}
            • EN + FR Parallel AST •{" "}
            <span style={{ color: COLORS.cyan }}>972,401 Subdivisions</span>
          </div>
        </div>

        {/* Main 2-Column Infographic Grid */}
        <div
          style={{
            flex: 1,
            display: "flex",
            gap: 28,
            minHeight: 0,
          }}
        >
          {/* LEFT: Proportional Corpus Treemap + Citation Architecture Stack */}
          <div
            style={{
              width: 870,
              flexShrink: 0,
              borderRadius: 20,
              background: COLORS.bgCard,
              border: `1px solid ${COLORS.borderStrong}`,
              padding: "22px 26px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 18,
              boxShadow: `0 22px 48px rgba(0, 0, 0, 0.52)`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONTS.mono,
              }}
            >
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: COLORS.cyan,
                  letterSpacing: "0.07em",
                }}
              >
                PROPORTIONAL STATUTORY TREEMAP (EN + FR CORPUS)
              </span>
              <span style={{ fontSize: 12, color: COLORS.textMuted }}>
                AREA ∝ SECTION COUNT
              </span>
            </div>

            {/* 2D Proportional Treemap Grid */}
            <div
              style={{
                height: 335,
                display: "flex",
                gap: 12,
                width: "100%",
              }}
            >
              {/* 85.6% Live Enacted Sections Column */}
              <div
                style={{
                  flex: liveSecs,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {/* Live Federal Regulations (~56% of live corpus) */}
                <div
                  style={{
                    flex: 56,
                    borderRadius: 14,
                    background:
                      "linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0.08) 100%)",
                    border: `1.5px solid ${COLORS.emerald}`,
                    padding: "16px 18px",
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
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        fontWeight: 800,
                        color: COLORS.emerald,
                        letterSpacing: "0.07em",
                      }}
                    >
                      CONSOLIDATED FEDERAL REGULATIONS (SOR / C.R.C.)
                    </span>
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: 6,
                        background: COLORS.emeraldSoft,
                        fontFamily: FONTS.mono,
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: COLORS.emerald,
                      }}
                    >
                      4,901 × 2 LANGS
                    </span>
                  </div>
                  <div>
                    <div
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 34,
                        fontWeight: 800,
                        color: COLORS.textPrimary,
                      }}
                    >
                      {formatInt(liveSecs)} Live Enacted Sections ({livePct}%)
                    </div>
                    <div style={{ fontSize: 13.5, color: COLORS.textSecondary }}>
                      4,764 regulations mechanically linked to their enabling
                      Act family via LIMS XML authority tags
                    </div>
                  </div>
                </div>

                {/* Bottom Split: Consolidated Acts + Constitutional Core */}
                <div style={{ flex: 44, display: "flex", gap: 12 }}>
                  <div
                    style={{
                      flex: 82,
                      borderRadius: 14,
                      background:
                        "linear-gradient(135deg, rgba(56, 189, 248, 0.22) 0%, rgba(56, 189, 248, 0.08) 100%)",
                      border: `1.5px solid ${COLORS.cyan}`,
                      padding: "14px 18px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        fontWeight: 800,
                        color: COLORS.cyan,
                        letterSpacing: "0.06em",
                      }}
                    >
                      PRIMARY ACTS OF PARLIAMENT
                    </span>
                    <div>
                      <div
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 28,
                          fontWeight: 800,
                          color: COLORS.textPrimary,
                        }}
                      >
                        {formatInt(corpus?.actsPerLang ?? 973)} Acts / Lang
                      </div>
                      <div style={{ fontSize: 13, color: COLORS.textSecondary }}>
                        1,946 EN+FR Act ASTs • 445 enabling families
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      flex: 24,
                      borderRadius: 14,
                      background:
                        "linear-gradient(135deg, rgba(255, 46, 76, 0.25) 0%, rgba(255, 46, 76, 0.10) 100%)",
                      border: `1.5px solid ${COLORS.crimson}`,
                      padding: "14px 14px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#FF8FA0",
                      }}
                    >
                      CONSTITUTION
                    </span>
                    <div>
                      <div
                        style={{
                          fontFamily: FONTS.mono,
                          fontSize: 24,
                          fontWeight: 800,
                          color: COLORS.textPrimary,
                        }}
                      >
                        224 s.
                      </div>
                      <div style={{ fontSize: 11.5, color: COLORS.textSecondary }}>
                        1867 • 1982 Charter
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 14.4% Repealed Tombstone Placeholders Column */}
              <div
                style={{
                  flex: tombSecs * 1.35,
                  borderRadius: 14,
                  background:
                    "linear-gradient(180deg, rgba(245, 158, 11, 0.20) 0%, rgba(15, 20, 34, 0.95) 100%)",
                  border: `1.5px dashed ${COLORS.amber}`,
                  padding: "16px 14px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: COLORS.amber,
                    letterSpacing: "0.06em",
                  }}
                >
                  REPEALED TOMBSTONES
                </span>
                <div>
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 28,
                      fontWeight: 800,
                      color: COLORS.amber,
                    }}
                  >
                    {formatInt(tombSecs)}
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 12,
                      color: COLORS.textPrimary,
                      fontWeight: 700,
                      marginTop: 2,
                    }}
                  >
                    {tombPct}% of corpus
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: COLORS.textMuted,
                      marginTop: 8,
                      lineHeight: 1.35,
                    }}
                  >
                    149 live citations still point into repealed tombstones
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Citation Architecture Proportional Bar */}
            <div
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                background: COLORS.bgCode,
                border: `1px solid ${COLORS.borderSubtle}`,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                }}
              >
                <span style={{ fontWeight: 800, color: COLORS.textPrimary }}>
                  CITATION EDGE ARCHITECTURE ({formatInt(totalCrossRefs)} TOTAL)
                </span>
                <span style={{ color: COLORS.amber, fontWeight: 700 }}>
                  33.8% XML-TAGGED • 66.2% PLAINTEXT
                </span>
              </div>

              <div
                style={{
                  height: 22,
                  width: "100%",
                  borderRadius: 8,
                  overflow: "hidden",
                  display: "flex",
                  gap: 2,
                }}
              >
                {refSegments.map((seg, i) => {
                  const grow = interpolate(
                    subFrame,
                    [15 + i * 8, 70 + i * 8],
                    [0, 1],
                    {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: Easing.out(Easing.cubic),
                    }
                  );
                  return (
                    <div
                      key={seg.label}
                      style={{
                        width: `${(seg.count / refSum) * 100 * grow}%`,
                        height: "100%",
                        background: seg.color,
                      }}
                    />
                  );
                })}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  fontFamily: FONTS.mono,
                  fontSize: 11,
                  color: COLORS.textSecondary,
                }}
              >
                {refSegments.map((seg) => (
                  <span key={seg.label}>
                    <span style={{ color: seg.color }}>■</span> {seg.label}:{" "}
                    <strong>{formatInt(seg.count)}</strong>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Top 8 Largest Consolidated Federal Statutes Ranked Bar Chart */}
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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: FONTS.mono,
              }}
            >
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: COLORS.emerald,
                  letterSpacing: "0.07em",
                }}
              >
                LARGEST FEDERAL ACTS BY ENACTED LIVE SECTIONS
              </span>
              <span style={{ fontSize: 12, color: COLORS.textMuted }}>
                SECTIONS • FORMAL DEFS
              </span>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-around",
                marginTop: 10,
                gap: 8,
              }}
            >
              {topActs.map((item, idx) => {
                const barProgress = spring({
                  frame: Math.max(0, subFrame - (12 + idx * 7)),
                  fps,
                  config: { damping: 17, stiffness: 140, mass: 0.85 },
                });
                const widthPct =
                  (item.liveSections / maxActSecs) * 100 * barProgress;
                const isITA = item.chapter === "I-3.3";
                const barColor = isITA
                  ? COLORS.amber
                  : idx < 3
                  ? COLORS.cyan
                  : COLORS.emerald;

                return (
                  <div
                    key={item.chapter}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 5,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: 14.5,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONTS.mono,
                            fontSize: 11.5,
                            fontWeight: 800,
                            color: barColor,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: "rgba(255,255,255,0.05)",
                            border: `1px solid ${COLORS.borderSubtle}`,
                          }}
                        >
                          {item.chapter}
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            color: COLORS.textPrimary,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {truncateText(item.act, 44)}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          fontFamily: FONTS.mono,
                          fontSize: 12.5,
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            color: COLORS.textMuted,
                            fontSize: 11.5,
                          }}
                        >
                          {formatInt(item.definitions)} defs
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            color: barColor,
                            minWidth: 74,
                            textAlign: "right",
                          }}
                        >
                          {formatInt(item.liveSections)} s.
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        height: 12,
                        width: "100%",
                        borderRadius: 6,
                        background: "rgba(255, 255, 255, 0.05)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${widthPct}%`,
                          borderRadius: 6,
                          background: `linear-gradient(90deg, ${barColor} 0%, rgba(255,255,255,0.85) 140%)`,
                          boxShadow: `0 0 12px ${barColor}`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
