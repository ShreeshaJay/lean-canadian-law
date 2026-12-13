export interface CorpusStats {
  instruments: number;
  actsPerLang: number;
  regulationsPerLang: number;
  totalSections: number;
  liveSections: number;
  repealedPlaceholders: number;
  subdivisions: number;
  constitutionSections: number;
  taggedCrossRefs: number;
  plaintextCitations: number;
  leanShards: number;
  leanVersion: string;
}

export interface FaultTotals {
  provedDanglingTagged: number;
  plaintextBrokenRefs: number;
  plaintextPrecisionPct?: number;
  repealedActRefs: number;
  repealedPrecisionPct?: number;
  duplicateSections: number;
  definitionCycles: number;
  structuralDivergences: number;
  bilingualSemanticMismatches: number;
}

export interface BrokenLinkItem {
  act: string;
  chapter: string;
  section: string;
  kind: string;
  quote: string;
  detail: string;
  leanTheorem: string;
}

export interface CycleNode {
  term: string;
  section: string;
  excerpt: string;
}

export interface SubgraphDefNode {
  term: string;
  section: string;
  refs: string[];
}

export interface FeaturedCycle {
  act: string;
  chapter: string;
  nodes: CycleNode[];
  subgraphNodes?: SubgraphDefNode[];
  leanTheorem: string;
  leanSnippet: string;
}

export interface BilingualMismatchItem {
  actEn: string;
  actFr: string;
  chapter: string;
  section: string;
  mismatchType: string;
  enQuote: string;
  enHighlight: string;
  frQuote: string;
  frHighlight: string;
  impact: string;
  leanTheorem: string;
  leanSnippet: string;
}

export interface RepealCallSite {
  section: string;
  citations: number;
  citingAlsoAmended: boolean;
}

export interface ParliamentBillCheck {
  bill: string;
  title: string;
  stage: string;
  clausesEncoded: number;
  amendmentOps: number;
  targetAct: string;
  addedSections?: string[];
  repealedSection: string;
  l2InsertedRefsChecked?: number;
  orphanedCitationsFound: number;
  l4DefRefsChecked?: number;
  l4CrossClauseFlagged?: number;
  repealCallSites?: RepealCallSite[];
  leanFile: string;
  leanTheorem: string;
}

export interface TopActStat {
  act: string;
  chapter: string;
  liveSections: number;
  definitions: number;
}

export interface ExternalTaxonomyItem {
  key: string;
  label: string;
  count: number;
  category: "valid-ext" | "other-fed" | "fault" | "xml-gap" | "unclassified" | string;
  samplePrecisionPct: number | null;
}

export interface LineageEraBucket {
  era: string;
  faults: number;
}

export interface FaultLineageStats {
  totalTracedRows: number;
  tierAVerified: number;
  tierBAttributed: number;
  tierCUnattributed: number;
  attributedPct: number;
  verifiedAmendingProvisionPct: number;
  byFaultClass?: Record<string, number>;
  buckets: LineageEraBucket[];
}

export interface InfographicsData {
  referenceBreakdown?: {
    externalTagged: number;
    internalTagged: number;
    definitionTagged: number;
    crossActTagged: number;
    plaintextResolved: number;
    plaintextDynamic: number;
    plaintextBroken: number;
  };
  topLargestActs?: TopActStat[];
  externalKernelRowsTotal?: number;
  externalFaultTaxonomy?: ExternalTaxonomyItem[];
  faultLineage?: FaultLineageStats;
}

export interface AttributionData {
  upstreamRepo: string;
  upstreamAuthor: string;
  upstreamLicense: string;
  inspirationRepo: string;
  inspirationAuthor: string;
  forkRepo: string;
  primarySources: string;
}

export interface AuditFindings {
  corpus: CorpusStats;
  faultTotals: FaultTotals;
  featuredBrokenLinks: BrokenLinkItem[];
  featuredCycle: FeaturedCycle;
  featuredBilingual: BilingualMismatchItem[];
  parliamentBillCheck: ParliamentBillCheck;
  infographics?: InfographicsData;
  attribution?: AttributionData;
}

export type AccentTone = "crimson" | "cyan" | "amber" | "emerald";

export interface CaptionHighlight {
  phrase: string;
  tone: AccentTone;
}

export interface CaptionSegment {
  startFrame: number;
  endFrame: number;
  text: string;
  speakerTag?: string;
  accent?: AccentTone;
  highlights?: CaptionHighlight[];
}
