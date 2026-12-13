import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { COLORS, FONTS, tonePalette, truncateText } from "../theme";
import type { AccentTone } from "../types";

export interface LeanInfoviewCardProps {
  fileName: string;
  theoremName: string;
  codeLines: string[];
  leanSnippet: string;
  localFrame: number;
  verifyAtFrame?: number;
  goalStatePending?: string;
  goalStateAccomplished?: string;
  accentTone?: AccentTone;
  height?: number;
}

const LEAN_KEYWORDS = new Set([
  "import",
  "namespace",
  "end",
  "def",
  "abbrev",
  "structure",
  "inductive",
  "theorem",
  "lemma",
  "example",
  "where",
  "by",
  "decide",
  "rfl",
  "true",
  "false",
  "Bool",
  "Nat",
  "String",
  "List",
]);

function renderHighlightedLeanLine(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("--")) {
    return <span style={{ color: COLORS.textDim, fontStyle: "italic" }}>{line}</span>;
  }

  const tokens = line.split(/(\s+|[:=≠→←()[\]{}.,]+)/g).filter((t) => t.length > 0);
  return tokens.map((tok, i) => {
    if (LEAN_KEYWORDS.has(tok)) {
      const isTactic = tok === "by" || tok === "decide" || tok === "rfl";
      const isDecl = tok === "theorem" || tok === "def" || tok === "structure";
      return (
        <span
          key={i}
          style={{
            color: isTactic
              ? COLORS.emerald
              : isDecl
              ? COLORS.crimson
              : COLORS.cyan,
            fontWeight: 700,
          }}
        >
          {tok}
        </span>
      );
    }
    if (tok === ":=" || tok === "≠" || tok === "=" || tok === ":") {
      return (
        <span key={i} style={{ color: COLORS.amber, fontWeight: 700 }}>
          {tok}
        </span>
      );
    }
    if (/^\d+$/.test(tok) || /^".*"$/.test(tok)) {
      return (
        <span key={i} style={{ color: COLORS.amber }}>
          {tok}
        </span>
      );
    }
    return (
      <span key={i} style={{ color: COLORS.textPrimary }}>
        {tok}
      </span>
    );
  });
}

export const LeanInfoviewCard: React.FC<LeanInfoviewCardProps> = ({
  fileName,
  theoremName,
  codeLines,
  leanSnippet,
  localFrame,
  verifyAtFrame = 170,
  goalStatePending = "⊢ hasCycle defGraph = true",
  goalStateAccomplished = "Goals accomplished 🎉  •  0 axioms  •  Kernel decidable witness verified",
  accentTone = "cyan",
  height = 640,
}) => {
  const { fps } = useVideoConfig();
  const palette = tonePalette(accentTone);

  const safeSnippet =
    leanSnippet.length > 240 ? `${leanSnippet.slice(0, 237)}...` : leanSnippet;
  const typeEndFrame = Math.max(30, verifyAtFrame - 20);
  const typedChars = Math.round(
    interpolate(localFrame, [15, typeEndFrame], [0, safeSnippet.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const visibleSnippet = safeSnippet.slice(0, typedChars);
  const showCursor = localFrame < verifyAtFrame && Math.floor(localFrame / 12) % 2 === 0;

  const isVerified = localFrame >= verifyAtFrame;
  const verifyPop = isVerified
    ? spring({
        frame: localFrame - verifyAtFrame,
        fps,
        config: { damping: 14, stiffness: 200, mass: 0.7 },
      })
    : 0;

  return (
    <div
      style={{
        width: "100%",
        height,
        borderRadius: 18,
        background: COLORS.bgCode,
        border: `1px solid ${isVerified ? COLORS.emerald : COLORS.borderStrong}`,
        boxShadow: isVerified
          ? `0 20px 50px rgba(0, 0, 0, 0.65), 0 0 32px rgba(16, 185, 129, 0.20)`
          : `0 20px 50px rgba(0, 0, 0, 0.65), 0 0 24px ${palette.soft}`,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: FONTS.mono,
        boxSizing: "border-box",
      }}
    >
      {/* VS Code Window Titlebar */}
      <div
        style={{
          height: 46,
          background: "#0D1322",
          borderBottom: `1px solid ${COLORS.borderSubtle}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 18px",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#FF5F56",
              display: "inline-block",
            }}
          />
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#FFBD2E",
              display: "inline-block",
            }}
          />
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#27C93F",
              display: "inline-block",
            }}
          />
          <div
            style={{
              marginLeft: 12,
              padding: "5px 12px",
              borderRadius: 6,
              background: COLORS.bgCode,
              border: `1px solid ${COLORS.borderSubtle}`,
              fontSize: 12.5,
              fontWeight: 700,
              color: COLORS.textPrimary,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span style={{ color: COLORS.cyan }}>∀</span>
            <span>{fileName}</span>
          </div>
        </div>

        <div
          style={{
            padding: "4px 10px",
            borderRadius: 6,
            background: isVerified ? COLORS.emeraldSoft : COLORS.cyanSoft,
            border: `1px solid ${isVerified ? COLORS.emerald : COLORS.cyan}`,
            fontSize: 11,
            fontWeight: 700,
            color: isVerified ? COLORS.emerald : COLORS.cyan,
            letterSpacing: "0.05em",
          }}
        >
          {isVerified ? "LEAN 4 KERNEL: VERIFIED" : "LEAN 4 SERVER: CHECKING"}
        </div>
      </div>

      {/* Top Pane: Lean 4 Source Code Editor */}
      <div
        style={{
          flex: 1.25,
          padding: "18px 22px",
          display: "flex",
          flexDirection: "column",
          gap: 7,
          overflow: "hidden",
          borderBottom: `1px solid ${COLORS.borderSubtle}`,
        }}
      >
        {codeLines.map((line, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 16,
              fontSize: 14.5,
              lineHeight: 1.5,
            }}
          >
            <span
              style={{
                width: 24,
                textAlign: "right",
                color: COLORS.textDim,
                userSelect: "none",
                flexShrink: 0,
              }}
            >
              {idx + 1}
            </span>
            <span
              style={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                flex: 1,
              }}
            >
              {renderHighlightedLeanLine(line)}
            </span>
          </div>
        ))}

        {/* Active Theorem Line Being Typed & Checked */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 16,
            fontSize: 15,
            lineHeight: 1.55,
            marginTop: 4,
            padding: "8px 10px",
            marginLeft: -10,
            borderRadius: 8,
            background: isVerified
              ? "rgba(16, 185, 129, 0.09)"
              : "rgba(56, 189, 248, 0.08)",
            borderLeft: `3px solid ${isVerified ? COLORS.emerald : COLORS.cyan}`,
          }}
        >
          <span
            style={{
              width: 24,
              textAlign: "right",
              color: isVerified ? COLORS.emerald : COLORS.cyan,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {codeLines.length + 1}
          </span>
          <span
            style={{
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              flex: 1,
            }}
          >
            {renderHighlightedLeanLine(visibleSnippet)}
            {showCursor ? (
              <span
                style={{
                  display: "inline-block",
                  width: 8,
                  height: 16,
                  background: COLORS.cyan,
                  marginLeft: 2,
                  verticalAlign: "text-bottom",
                }}
              />
            ) : null}
          </span>
        </div>
      </div>

      {/* Bottom Pane: Lean 4 Infoview */}
      <div
        style={{
          flex: 0.95,
          background: "#070B14",
          padding: "18px 22px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: COLORS.textMuted,
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span style={{ color: COLORS.cyan }}>▸</span>
            <span>LEAN INFOVIEW • TACTIC & KERNEL DIAGNOSTICS</span>
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: COLORS.textDim,
            }}
          >
            {truncateText(theoremName, 44)}
          </div>
        </div>

        {!isVerified ? (
          <div
            style={{
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(245, 158, 11, 0.08)",
              border: `1px solid rgba(245, 158, 11, 0.35)`,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: COLORS.amber,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span>⟳</span>
              <span>Evaluating decidable proof obligation in kernel...</span>
            </div>
            <div
              style={{
                fontSize: 14,
                color: COLORS.textPrimary,
                paddingLeft: 4,
              }}
            >
              {truncateText(goalStatePending, 90)}
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: "14px 18px",
              borderRadius: 12,
              background: "rgba(16, 185, 129, 0.13)",
              border: `1.5px solid ${COLORS.emerald}`,
              boxShadow: `0 0 24px rgba(16, 185, 129, 0.18)`,
              transform: `scale(${0.96 + 0.04 * verifyPop})`,
              display: "flex",
              flexDirection: "column",
              gap: 7,
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: COLORS.emerald,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span>✓</span>
              <span>{goalStateAccomplished}</span>
            </div>
            <div
              style={{
                fontSize: 12.5,
                color: COLORS.textSecondary,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>Theorem: {truncateText(theoremName, 54)}</span>
              <span style={{ color: COLORS.emerald, fontWeight: 700 }}>
                #print axioms → ∅ (Zero Axioms)
              </span>
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 11,
            color: COLORS.textDim,
          }}
        >
          <span>Decidable equality & graph reachability reduced in C++ kernel</span>
          <span>UTF-8 • Lean 4</span>
        </div>
      </div>
    </div>
  );
};
