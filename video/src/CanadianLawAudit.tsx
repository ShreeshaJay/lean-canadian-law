import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { KineticCaption } from "./components/KineticCaption";
import { TopHud } from "./components/TopHud";
import rawFindings from "./data/findings.json";
import { Scene1Scale } from "./scenes/Scene1Scale";
import { Scene2FaultsAndCycles } from "./scenes/Scene2FaultsAndCycles";
import { Scene3BilingualTwist } from "./scenes/Scene3BilingualTwist";
import { Scene4ParliamentCI } from "./scenes/Scene4ParliamentCI";
import { ACT_RANGES, COLORS, formatInt, truncateText } from "./theme";
import type { AuditFindings, CaptionSegment } from "./types";

const findings: AuditFindings = rawFindings as AuditFindings;

export const CanadianLawAudit: React.FC = () => {
  const frame = useCurrentFrame();

  const captions: CaptionSegment[] = useMemo(() => {
    const actsCount = formatInt(findings.corpus?.actsPerLang ?? 973);
    const regsCount = formatInt(findings.corpus?.regulationsPerLang ?? 4901);
    const totalSections = formatInt(findings.corpus?.totalSections ?? 269084);
    const liveSections = formatInt(findings.corpus?.liveSections ?? 230345);

    const provedTagged = formatInt(
      findings.faultTotals?.provedDanglingTagged ?? 132
    );
    const brokenRefs = formatInt(
      findings.faultTotals?.plaintextBrokenRefs ?? 11793
    );
    const ghostRefs = formatInt(findings.faultTotals?.repealedActRefs ?? 2566);

    const cycleAct = truncateText(
      findings.featuredCycle?.act || "Income Tax Act",
      38
    );

    const bilingualList = findings.featuredBilingual ?? [];
    const b0 = bilingualList[0];
    const b1 = bilingualList[1];

    const b0Sec = truncateText(b0?.section || "Sched. I, s. 260.1", 20);
    const b0En = truncateText(b0?.enHighlight || "1/4-inch iron or steel pipe", 28);
    const b0Fr = truncateText(b0?.frHighlight || "1 1/4 pouce", 28);

    const bilingualSegments: CaptionSegment[] =
      bilingualList.length >= 2 && b1
        ? [
            {
              startFrame: 3240,
              endFrame: 3720,
              speakerTag: "DIFF 01",
              accent: "crimson",
              text: `Conflict #1 (${b0Sec}): XML corruption shrank '${b0Fr}' to '${b0En}' — a 25× pipe area loss.`,
              highlights: [
                { phrase: `'${b0Fr}'`, tone: "cyan" },
                { phrase: `'${b0En}'`, tone: "crimson" },
                { phrase: "25× pipe area loss", tone: "amber" },
              ],
            },
            {
              startFrame: 3720,
              endFrame: 4200,
              speakerTag: "DIFF 02",
              accent: "cyan",
              text: `Conflict #2 (${truncateText(
                b1.section,
                18
              )}): English '${truncateText(
                b1.enHighlight,
                22
              )}' vs French '${truncateText(
                b1.frHighlight,
                22
              )}' — modal asymmetry proved by decide.`,
              highlights: [
                {
                  phrase: `'${truncateText(b1.enHighlight, 22)}'`,
                  tone: "crimson",
                },
                {
                  phrase: `'${truncateText(b1.frHighlight, 22)}'`,
                  tone: "cyan",
                },
                { phrase: "by decide", tone: "emerald" },
              ],
            },
          ]
        : [
            {
              startFrame: 3240,
              endFrame: 4200,
              speakerTag: "EN ≠ FR",
              accent: "crimson",
              text: `Same section (${b0Sec}): English binds '${b0En}' — while French binds '${b0Fr}'.`,
              highlights: [
                { phrase: `'${b0En}'`, tone: "crimson" },
                { phrase: `'${b0Fr}'`, tone: "cyan" },
              ],
            },
          ];

    const billCode = truncateText(
      findings.parliamentBillCheck?.bill || "Bill C-43 (45-1)",
      20
    );
    const amendmentOps = formatInt(
      findings.parliamentBillCheck?.amendmentOps ?? 276
    );
    const orphanCount = formatInt(
      findings.parliamentBillCheck?.orphanedCitationsFound ?? 15
    );
    const repealedSec = truncateText(
      findings.parliamentBillCheck?.repealedSection || "s. 122.72",
      18
    );

    return [
      // ACT 1: 0..1260 (21.0s)
      {
        startFrame: 0,
        endFrame: 330,
        speakerTag: "ACT I",
        accent: "cyan",
        text: "Canadian federal law — compiled into Lean 4, building on Richardson Dackam’s open-source corpus.",
        highlights: [
          { phrase: "Canadian federal law", tone: "crimson" },
          { phrase: "Lean 4", tone: "cyan" },
          { phrase: "Richardson Dackam’s", tone: "emerald" },
        ],
      },
      {
        startFrame: 330,
        endFrame: 660,
        speakerTag: "CORPUS",
        accent: "emerald",
        text: `${actsCount} Acts and ${regsCount} Regulations per language — over 553,000 statutory citations checked.`,
        highlights: [
          { phrase: `${actsCount} Acts`, tone: "cyan" },
          { phrase: `${regsCount} Regulations`, tone: "emerald" },
          { phrase: "553,000 statutory citations", tone: "amber" },
        ],
      },
      {
        startFrame: 660,
        endFrame: 960,
        speakerTag: "TREEMAP",
        accent: "cyan",
        text: `${liveSections} live enacted sections mapped alongside 38,739 repealed tombstones and 224 constitutional provisions.`,
        highlights: [
          { phrase: `${liveSections} live enacted sections`, tone: "emerald" },
          { phrase: "38,739 repealed tombstones", tone: "amber" },
          { phrase: "224 constitutional provisions", tone: "crimson" },
        ],
      },
      {
        startFrame: 960,
        endFrame: 1260,
        speakerTag: "SCALE",
        accent: "emerald",
        text: "From the Bank Act and Criminal Code to the Income Tax Act — compiled across 125 Lean 4.23.0 shards.",
        highlights: [
          { phrase: "Bank Act", tone: "cyan" },
          { phrase: "Criminal Code", tone: "emerald" },
          { phrase: "125 Lean 4.23.0 shards", tone: "amber" },
        ],
      },

      // ACT 2: 1260..2940 (28.0s)
      {
        startFrame: 1260,
        endFrame: 1800,
        speakerTag: "ACT II",
        accent: "crimson",
        text: `Statutory compiler diagnostics: ${provedTagged} proved XML dangling links, ${brokenRefs} plaintext faults (96.7% precision), and ${ghostRefs} repealed-Act refs.`,
        highlights: [
          { phrase: `${provedTagged} proved XML dangling links`, tone: "emerald" },
          { phrase: `${brokenRefs} plaintext faults`, tone: "crimson" },
          { phrase: `${ghostRefs} repealed-Act refs`, tone: "amber" },
        ],
      },
      {
        startFrame: 1800,
        endFrame: 2340,
        speakerTag: "GIT BLAME",
        accent: "amber",
        text: "External taxonomy separates valid standards & Gazette refs from true debt — tracing 91.3% of faults by enactment era.",
        highlights: [
          { phrase: "valid standards & Gazette refs", tone: "emerald" },
          { phrase: "91.3% of faults", tone: "amber" },
          { phrase: "enactment era", tone: "crimson" },
        ],
      },
      {
        startFrame: 2340,
        endFrame: 2640,
        speakerTag: "25-NODE GRAPH",
        accent: "amber",
        text: `Inside ${cycleAct} s. 127(9), 25 defined terms form a dense web containing a non-founded 3-term loop.`,
        highlights: [
          { phrase: `${cycleAct} s. 127(9)`, tone: "cyan" },
          { phrase: "25 defined terms", tone: "amber" },
          { phrase: "non-founded 3-term loop", tone: "crimson" },
        ],
      },
      {
        startFrame: 2640,
        endFrame: 2940,
        speakerTag: "0 AXIOMS",
        accent: "emerald",
        text: "Every structural fault and cycle witness is verified in the Lean 4.23.0 kernel with zero axioms via 'by decide'.",
        highlights: [
          { phrase: "Lean 4.23.0 kernel", tone: "cyan" },
          { phrase: "zero axioms", tone: "emerald" },
          { phrase: "'by decide'", tone: "emerald" },
        ],
      },

      // ACT 3: 2940..4200 (21.0s)
      {
        startFrame: 2940,
        endFrame: 3240,
        speakerTag: "ACT III • S. 18",
        accent: "crimson",
        text: "Constitution Act, 1982 s. 18: English and French statutes are EQUALLY authoritative federal law.",
        highlights: [
          { phrase: "Constitution Act, 1982 s. 18", tone: "amber" },
          { phrase: "EQUALLY authoritative federal law", tone: "crimson" },
        ],
      },
      ...bilingualSegments,

      // ACT 4: 4200..5400 (20.0s)
      {
        startFrame: 4200,
        endFrame: 4560,
        speakerTag: "ACT IV • CI/CD",
        accent: "cyan",
        text: `CI/CD for Parliament: live ${billCode} (${amendmentOps} formal amendment ops) typechecked against the Income Tax Act.`,
        highlights: [
          { phrase: "CI/CD for Parliament", tone: "emerald" },
          { phrase: billCode, tone: "cyan" },
          { phrase: `${amendmentOps} formal amendment ops`, tone: "amber" },
        ],
      },
      {
        startFrame: 4560,
        endFrame: 4920,
        speakerTag: "IMPACT GRAPH",
        accent: "amber",
        text: `Clause 49's staged repeal of ${repealedSec} automatically surfaces all ${orphanCount} downstream call sites across 5 ITA sections.`,
        highlights: [
          { phrase: `staged repeal of ${repealedSec}`, tone: "crimson" },
          { phrase: `${orphanCount} downstream call sites`, tone: "amber" },
          { phrase: "5 ITA sections", tone: "emerald" },
        ],
      },
      {
        startFrame: 4920,
        endFrame: 5400,
        speakerTag: "CREDITS",
        accent: "cyan",
        text: `${totalSections} sections audited in Lean 4. Built on richardsondx/lean-canadian-law (MIT), inspired by lexifina/lean-us-law.`,
        highlights: [
          { phrase: `${totalSections} sections`, tone: "cyan" },
          { phrase: "richardsondx/lean-canadian-law", tone: "emerald" },
          { phrase: "lexifina/lean-us-law", tone: "amber" },
        ],
      },
    ];
  }, []);

  const gridShiftX = (frame * 0.25) % 64;
  const gridShiftY = (frame * 0.18) % 64;
  const glowShift = Math.sin(frame / 90) * 60;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgObsidian,
        overflow: "hidden",
      }}
    >
      {/* Animated Engineering Grid Background */}
      <div
        style={{
          position: "absolute",
          inset: -64,
          backgroundImage: `
            linear-gradient(to right, rgba(56, 189, 248, 0.042) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(56, 189, 248, 0.042) 1px, transparent 1px)
          `,
          backgroundSize: "64px 64px",
          transform: `translate(${gridShiftX}px, ${gridShiftY}px)`,
          pointerEvents: "none",
        }}
      />

      {/* Ambient Radial Atmospheric Glows */}
      <div
        style={{
          position: "absolute",
          top: -220 + glowShift,
          right: -180,
          width: 960,
          height: 960,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(56, 189, 248, 0.11) 0%, rgba(6, 8, 15, 0) 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -260 - glowShift,
          left: -180,
          width: 960,
          height: 960,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(255, 46, 76, 0.10) 0%, rgba(6, 8, 15, 0) 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Persistent Top Kernel Status HUD */}
      <TopHud findings={findings} />

      {/* 4-Act Storyboard Sequences (5,400 frames @ 60fps = 90.0s exact) */}
      <Sequence
        from={ACT_RANGES.act1.start}
        durationInFrames={ACT_RANGES.act1.duration}
        name="Act1-CorpusArchitecture"
      >
        <Scene1Scale findings={findings} />
      </Sequence>

      <Sequence
        from={ACT_RANGES.act2.start}
        durationInFrames={ACT_RANGES.act2.duration}
        name="Act2-FaultsAndLineage"
      >
        <Scene2FaultsAndCycles findings={findings} />
      </Sequence>

      <Sequence
        from={ACT_RANGES.act3.start}
        durationInFrames={ACT_RANGES.act3.duration}
        name="Act3-BilingualTwist"
      >
        <Scene3BilingualTwist findings={findings} />
      </Sequence>

      <Sequence
        from={ACT_RANGES.act4.start}
        durationInFrames={ACT_RANGES.act4.duration}
        name="Act4-ParliamentCIAndCredits"
      >
        <Scene4ParliamentCI findings={findings} />
      </Sequence>

      {/* Persistent High-Contrast Synced Kinetic Caption Bar */}
      <KineticCaption segments={captions} />
    </AbsoluteFill>
  );
};
