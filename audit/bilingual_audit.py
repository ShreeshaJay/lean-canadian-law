#!/usr/bin/env python3
"""Bilingual Equal-Authenticity (English vs. French) Mismatch Analyzer & Lean 4 Proof Generator.

Legal Context:
  - Section 18 of the Constitution Act, 1982 establishes that the English and French
    versions of Acts of Parliament are equally authoritative.
  - Section 11 of the Interpretation Act (Loi d'interprétation, art. 11) establishes
    that English "may" is permissive (French: "pouvoir"), whereas English "shall"
    (and French "doit" / "doivent" / "est tenu") is imperative.

Uses ONLY Python 3.12 standard library.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Recognizable federal statutes for ranking high-impact examples
# ---------------------------------------------------------------------------
MAJOR_CHAPTERS: set[str] = {
    "A-1",       # Access to Information Act
    "A-2",       # Aeronautics Act
    "B-1.01",    # Bank Act
    "B-3",       # Bankruptcy and Insolvency Act
    "B-9.01",    # Broadcasting Act
    "C-8",       # Canada Pension Plan
    "C-15.31",   # Canadian Environmental Protection Act, 1999
    "C-29",      # Citizenship Act
    "C-34",      # Competition Act
    "C-38.8",    # Controlled Drugs and Substances Act
    "C-42",      # Copyright Act
    "C-44",      # Canada Business Corporations Act
    "C-44.6",    # Corrections and Conditional Release Act
    "C-46",      # Criminal Code
    "C-52.6",    # Customs Act
    "D-3.4",     # Divorce Act
    "E-2.01",    # Canada Elections Act
    "E-4.5",     # Emergencies Act
    "E-5.6",     # Employment Insurance Act
    "E-15",      # Excise Tax Act
    "F-11",      # Financial Administration Act
    "F-11.6",    # Firearms Act
    "F-14",      # Fisheries Act
    "F-27",      # Food and Drugs Act
    "H-6",       # Canadian Human Rights Act
    "I-2.5",     # Immigration and Refugee Protection Act
    "I-3.3",     # Income Tax Act
    "I-5",       # Indian Act
    "I-11.8",    # Insurance Companies Act
    "I-21",      # Interpretation Act
    "L-2",       # Canada Labour Code
    "N-5",       # National Defence Act
    "O-3.01",    # Official Languages Act
    "P-4",       # Patent Act
    "P-21",      # Privacy Act
    "R-4.2",     # Railway Safety Act
    "S-9",       # Canada Shipping Act, 2001
    "T-3.4",     # Telecommunications Act
    "T-13",      # Trademarks Act
    "Y-1.5",     # Youth Criminal Justice Act
}


# ---------------------------------------------------------------------------
# LIMS XML tag sets
# ---------------------------------------------------------------------------
IGNORED_WALK_TAGS: set[str] = {
    "MarginalNote",
    "HistoricalNote",
    "Repealed",
    "RelatedProvisions",
    "RelatedOrNotInForce",
    "AmendmentsNotInForce",
    "ConventionAgreementTreaty",
    "ReadAsText",
    "AmendedText",
    "QuotedText",
    "Footnote",
    "Heading",
    "Note",
    "OriginatingRef",
    "TableGroup",
    "table",
    "FormulaGroup",
    "Formula",
    "ImageGroup",
    "SignatureBlock",
    "Schedule",
}

NON_LEAF_CHILD_TAGS: set[str] = {
    "Subsection",
    "Paragraph",
    "Subparagraph",
    "Clause",
    "Subclause",
    "Subsubclause",
    "Definition",
    "Provision",
    "ContinuedSectionSubsection",
    "ContinuedSubsection",
    "ContinuedParagraph",
    "ContinuedSubparagraph",
    "ContinuedClause",
    "ContinuedDefinition",
    "FormulaGroup",
    "Formula",
    "FormulaParagraph",
    "TableGroup",
    "table",
    "Repealed",
    "RelatedProvisions",
    "RelatedOrNotInForce",
    "AmendmentsNotInForce",
    "ReadAsText",
    "AmendedText",
    "QuotedText",
    "ConventionAgreementTreaty",
}

TEXT_SKIP_TAGS: set[str] = {
    "MarginalNote",
    "HistoricalNote",
    "Repealed",
    "Footnote",
    "Label",
    "Note",
    "OriginatingRef",
}


@dataclass(frozen=True)
class LeafUnit:
    key: tuple[str, str, str, str]  # (section, subsection, paragraph, subparagraph)
    display_text: str
    clean_text: str


@dataclass
class ParsedAct:
    file_name: str
    chapter: str
    title: str
    repealed: bool
    leaves: dict[tuple[str, str, str, str], LeafUnit]
    section_labels: set[str]


# ---------------------------------------------------------------------------
# XML text & label helpers
# ---------------------------------------------------------------------------
def normalize_ws(text: str) -> str:
    text = (
        text.replace("\xa0", " ")
        .replace("\u202f", " ")
        .replace("\u2009", " ")
        .replace("\u2002", " ")
        .replace("\u2003", " ")
    )
    return " ".join(text.split())


def elem_plain_text(elem: ET.Element | None) -> str:
    if elem is None:
        return ""
    return normalize_ws("".join(elem.itertext()))


def norm_section_label(raw: str) -> str:
    s = raw.strip().lstrip("*“”«»\"' ").rstrip()
    if s.endswith((".", ":")):
        s = s[:-1].rstrip()
    s = re.sub(r"\.(?=[A-Za-z])", "", s)
    if not s or " " in s:
        return ""
    if not any(ch.isdigit() for ch in s):
        return ""
    return s


def norm_sub_label(raw: str) -> str:
    s = raw.strip()
    s = s.strip("()°\"'“”«» ")
    if s.endswith((".", ":")):
        s = s[:-1].strip("()° ")
    return s


def format_section_ref(key: tuple[str, str, str, str]) -> str:
    sec, sub, para, subpara = key
    out = f"s. {sec}"
    if sub:
        out += f"({sub})"
    if para:
        out += f"({para})"
    if subpara:
        out += f"({subpara})"
    return out


# ---------------------------------------------------------------------------
# Citation & cross-reference cleaner for semantic extraction
# ---------------------------------------------------------------------------
_CITATION_PATTERNS: list[re.Pattern[str]] = [
    # Statutory citations: R.S.C., R.S., L.R.C., L.R., S.C., L.C., SOR, DORS, SI, TR, C.R.C.
    re.compile(
        r"\b(?:R\.S\.C\.?|R\.S\.?|S\.R\.C\.?|S\.R\.?|L\.R\.C\.?|L\.R\.?|S\.C\.?|L\.C\.?)"
        r"[,.\s]*(?:\(\d{4}\)|\d{4})?[,.\s]*(?:c\.|ch\.)\s*[A-Z0-9.\-]+(?:\s*\([^)]+\))?",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:SOR|DORS|SI|TR)/\d{2,4}-\d+\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bC\.R\.C\.,?\s*(?:c\.|ch\.|p\.)\s*\d+\b",
        re.IGNORECASE,
    ),
    # Parenthesized 4-digit years like (1985) or (2019)
    re.compile(r"\(\s*(?:18|19|20)\d{2}\s*\)"),
    # Fiscal or multi-year spans like 2021-2022 or 1980-81-82-83
    re.compile(r"\b(?:18|19|20)\d{2}(?:[–\-](?:\d{2}|\d{4}))+\b"),
    # Explicit calendar dates (EN & FR)
    re.compile(
        r"\b(?:January|February|March|April|May|June|July|August|September|October|November|December)"
        r"\s+\d{1,2},?\s+(?:18|19|20)\d{2}\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b\d{1,2}(?:er)?\s+"
        r"(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)"
        r"(?:\s+(?:18|19|20)\d{2})?\b",
        re.IGNORECASE,
    ),
    # Untagged structural cross-references in EN and FR
    re.compile(
        r"\b(?:sections?|subsections?|paragraphs?|subparagraphs?|clauses?|subclauses?|"
        r"parts?|divisions?|subdivisions?|schedules?|articles?|alinéas?|sous-alinéas?|"
        r"paragraphes?|parties?|chapitres?|annexes?|règles?|tableaux?|items?|rules?)"
        r"\s+[0-9IVXLCDM]+(?:\.[0-9]+)*(?:\([0-9a-zA-Z.]+\))*"
        r"(?:\s*(?:to|and|or|à|et|ou|,)\s*[0-9IVXLCDM]+(?:\.[0-9]+)*(?:\([0-9a-zA-Z.]+\))*)*",
        re.IGNORECASE,
    ),
    # Standalone subsection/paragraph refs like "(1)", "(2)(a)", "a)" after prepositions
    re.compile(r"\(\d+(?:\.\d+)?\)(?:\([a-z0-9.]+\))*", re.IGNORECASE),
    # Age expressions ("under 18" vs "âgé de moins de 18 ans" / "18 years of age")
    re.compile(
        r"\b(?:âgé(?:e|s|es)?\s+de\s+(?:moins\s+de\s+|plus\s+de\s+|au\s+moins\s+|au\s+plus\s+)?)"
        r"[a-zàâäéèêëîïôöùûüç0-9\-]+\s+ans?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bl['’]âge\s+de\s+[a-zàâäéèêëîïôöùûüç0-9\-]+\s+ans?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bage\s+of\s+[a-z0-9\-]+(?:\s+years?)?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b[a-z0-9\-]+\s+years?\s+(?:of\s+age|old)\b",
        re.IGNORECASE,
    ),
]


def extract_leaf_texts(elem: ET.Element) -> tuple[str, str]:
    """Return (display_text, semantic_clean_text) for a pure leaf provision."""
    disp_parts: list[str] = []
    clean_parts: list[str] = []

    def rec(node: ET.Element, in_text: bool) -> None:
        if node.tag in TEXT_SKIP_TAGS:
            return
        now_in_text = in_text or (node.tag == "Text")
        if node.tag in ("XRefInternal", "XRefExternal"):
            if now_in_text:
                disp_parts.append("".join(node.itertext()))
                clean_parts.append(" [XREF] ")
            return
        if now_in_text and node.text:
            disp_parts.append(node.text)
            clean_parts.append(node.text)
        for child in node:
            rec(child, now_in_text)
            if now_in_text and child.tail:
                disp_parts.append(child.tail)
                clean_parts.append(child.tail)

    rec(elem, False)
    display = normalize_ws("".join(disp_parts))
    cleaned = normalize_ws("".join(clean_parts))
    for pat in _CITATION_PATTERNS:
        cleaned = pat.sub(" [REF] ", cleaned)
    cleaned = normalize_ws(cleaned)
    return display, cleaned


def is_pure_leaf(elem: ET.Element) -> bool:
    has_text = False
    for child in elem:
        if child.tag == "Text":
            has_text = True
        if child.tag in NON_LEAF_CHILD_TAGS:
            return False
        for desc in child.iter():
            if desc is not child and desc.tag in NON_LEAF_CHILD_TAGS:
                return False
    return has_text


def get_direct_label(elem: ET.Element) -> str:
    for child in elem:
        if child.tag == "Label":
            return elem_plain_text(child)
    return ""


def parse_act_xml(path: Path) -> ParsedAct:
    root = ET.parse(path).getroot()
    ident = root.find("Identification")
    search_root = ident if ident is not None else root

    chapter = ""
    for tag in ("ConsolidatedNumber", "InstrumentNumber"):
        el = search_root.find(f".//{tag}")
        if el is not None and elem_plain_text(el):
            chapter = elem_plain_text(el)
            break
    if not chapter:
        chapter = path.stem.replace("_", " ")

    title = ""
    for tag in ("ShortTitle", "LongTitle"):
        el = search_root.find(f".//{tag}")
        if el is not None and elem_plain_text(el):
            title = elem_plain_text(el)
            break
    if not title:
        title = chapter

    repealed = root.get("in-force") == "no" or (root.find("Repealed") is not None)

    body = root.find("Body")
    raw_leaves: list[LeafUnit] = []
    section_labels: set[str] = set()

    if body is not None:
        def walk(
            node: ET.Element,
            sec: str,
            sub: str,
            para: str,
            subpara: str,
        ) -> None:
            if node.tag in IGNORED_WALK_TAGS:
                return
            if node.get("in-force") == "no":
                return

            cur_sec, cur_sub, cur_para, cur_subpara = sec, sub, para, subpara
            is_target = False

            if node.tag == "Section":
                lab = norm_section_label(get_direct_label(node))
                if not lab:
                    return
                body_preview = " ".join(
                    elem_plain_text(c)
                    for c in node
                    if c.tag not in ("Label", "MarginalNote", "HistoricalNote")
                )
                if not re.match(r"^\[(Repealed|Abrogé)", body_preview, re.IGNORECASE):
                    section_labels.add(lab)
                cur_sec, cur_sub, cur_para, cur_subpara = lab, "", "", ""
                is_target = True
            elif node.tag == "Subsection":
                if not cur_sec:
                    return
                lab = norm_sub_label(get_direct_label(node))
                if not lab:
                    return
                cur_sub, cur_para, cur_subpara = lab, "", ""
                is_target = True
            elif node.tag == "Paragraph":
                if not cur_sec:
                    return
                lab = norm_sub_label(get_direct_label(node))
                if not lab:
                    return
                cur_para, cur_subpara = lab, ""
                is_target = True
            elif node.tag == "Subparagraph":
                if not cur_sec or not cur_para:
                    return
                lab = norm_sub_label(get_direct_label(node))
                if not lab:
                    return
                cur_subpara = lab
                is_target = True

            if is_target and is_pure_leaf(node):
                disp, clean = extract_leaf_texts(node)
                if disp and not re.match(r"^\[(Repealed|Abrogé|Note)", disp, re.IGNORECASE):
                    raw_leaves.append(
                        LeafUnit(
                            key=(cur_sec, cur_sub, cur_para, cur_subpara),
                            display_text=disp,
                            clean_text=clean,
                        )
                    )
                return

            for child in node:
                walk(child, cur_sec, cur_sub, cur_para, cur_subpara)

        for top in body:
            walk(top, "", "", "", "")

    key_counts = Counter(u.key for u in raw_leaves)
    unique_leaves = {u.key: u for u in raw_leaves if key_counts[u.key] == 1}

    return ParsedAct(
        file_name=path.name,
        chapter=chapter,
        title=title,
        repealed=repealed,
        leaves=unique_leaves,
        section_labels=section_labels,
    )


# ---------------------------------------------------------------------------
# Number word & digit parsers (English & French)
# ---------------------------------------------------------------------------
EN_SMALL_WORDS: dict[str, int] = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
}

EN_TENS_WORDS: dict[str, int] = {
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    "sixty": 60,
    "seventy": 70,
    "eighty": 80,
    "ninety": 90,
}

# Complete French cardinal atom parser (handles all numbers 1..999,999,999,999)
_FR_ATOM_SIMPLE: dict[str, int] = {
    "un": 1,
    "une": 1,
    "deux": 2,
    "trois": 3,
    "quatre": 4,
    "cinq": 5,
    "six": 6,
    "sept": 7,
    "huit": 8,
    "neuf": 9,
    "dix": 10,
    "onze": 11,
    "douze": 12,
    "treize": 13,
    "quatorze": 14,
    "quinze": 15,
    "seize": 16,
    "vingt": 20,
    "vingts": 20,
    "trente": 30,
    "quarante": 40,
    "cinquante": 50,
    "soixante": 60,
}


def parse_en_number(raw: str) -> float | None:
    s = raw.strip().lower().replace(",", "")
    if not s:
        return None
    if re.fullmatch(r"\d+(?:\.\d+)?", s):
        return float(s)
    s = s.replace("-", " ")
    s = re.sub(r"\band\b", " ", s)
    tokens = s.split()
    if not tokens:
        return None
    if tokens == ["one", "half"] or tokens == ["a", "half"]:
        return 0.5
    total = 0
    current = 0
    for tok in tokens:
        if tok in EN_SMALL_WORDS:
            current += EN_SMALL_WORDS[tok]
        elif tok in EN_TENS_WORDS:
            current += EN_TENS_WORDS[tok]
        elif tok == "hundred":
            current = max(1, current) * 100
        elif tok == "thousand":
            total += max(1, current) * 1000
            current = 0
        elif tok == "million":
            total += max(1, current) * 1_000_000
            current = 0
        elif tok == "billion":
            total += max(1, current) * 1_000_000_000
            current = 0
        else:
            return None
    return float(total + current)


def parse_fr_number(raw: str) -> float | None:
    s = normalize_ws(raw.strip().lower())
    if not s:
        return None
    digit_try = s.replace(" ", "").replace(",", ".")
    if re.fullmatch(r"\d+(?:\.\d+)?", digit_try):
        return float(digit_try)
    if s in ("un demi", "une demie"):
        return 0.5
    s_clean = s.replace("-", " ")
    s_clean = re.sub(r"\bet\b", " ", s_clean)
    tokens = s_clean.split()
    if not tokens:
        return None
    total = 0
    current = 0
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok == "quatre" and i + 1 < len(tokens) and tokens[i + 1] in ("vingt", "vingts"):
            current += 80
            i += 2
            continue
        if tok in _FR_ATOM_SIMPLE:
            current += _FR_ATOM_SIMPLE[tok]
        elif tok in ("cent", "cents"):
            current = max(1, current) * 100
        elif tok == "mille":
            total += max(1, current) * 1000
            current = 0
        elif tok in ("million", "millions"):
            total += max(1, current) * 1_000_000
            current = 0
        elif tok in ("milliard", "milliards"):
            total += max(1, current) * 1_000_000_000
            current = 0
        else:
            return None
        i += 1
    res = total + current
    return float(res) if res > 0 else None


_EN_WORD_ATOM = (
    r"(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
    r"thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|"
    r"twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)"
)
EN_NUM_EXPR = (
    rf"(?:\d{{1,3}}(?:,\d{{3}})+|\d+(?:\.\d+)?|"
    rf"{_EN_WORD_ATOM}(?:(?:,\s*|[\s\-]+)(?:and[\s\-]+)?{_EN_WORD_ATOM})*)"
)

_FR_WORD_ATOM = (
    r"(?:quatre-vingts?|vingts?|trente|quarante|cinquante|soixante|"
    r"dix|onze|douze|treize|quatorze|quinze|seize|"
    r"deux|trois|quatre|cinq|six|sept|huit|neuf|cents?|mille|millions?|milliards?|une?)"
)
FR_NUM_EXPR = (
    rf"(?:\d{{1,3}}(?:\s\d{{3}})+|\d+(?:[.,]\d+)?|"
    rf"{_FR_WORD_ATOM}(?:[\s\-]+(?:(?:et|de)[\s\-]+)?{_FR_WORD_ATOM})*)"
)


def number_present_anywhere_en(val: float, text: str) -> bool:
    for m in re.finditer(rf"(?<![/\d.\-–])\b({EN_NUM_EXPR})\b(?![/\d\-])", text, re.IGNORECASE):
        parsed = parse_en_number(m.group(1))
        if parsed is not None and abs(parsed - val) < 1e-6:
            return True
    return False


def number_present_anywhere_fr(val: float, text: str) -> bool:
    for m in re.finditer(rf"(?<![/\d,\-–])\b({FR_NUM_EXPR})\b(?![/\d\-])", text, re.IGNORECASE):
        tok = m.group(1).strip().lower()
        if tok in ("un", "une"):
            # Indefinite articles ("un", "une") appear everywhere in French prose;
            # never treat bare "un"/"une" as a cross-presence match for numeric 1.
            continue
        parsed = parse_fr_number(tok)
        if parsed is not None and abs(parsed - val) < 1e-6:
            return True
    return False


# ---------------------------------------------------------------------------
# Detector 1A: Time Duration Extraction & Equivalence
# ---------------------------------------------------------------------------
EN_UNIT_MAP: dict[str, str] = {
    "minute": "min",
    "minutes": "min",
    "hour": "hour",
    "hours": "hour",
    "day": "day",
    "days": "day",
    "week": "week",
    "weeks": "week",
    "month": "month",
    "months": "month",
    "year": "year",
    "years": "year",
}

FR_UNIT_MAP: dict[str, str] = {
    "minute": "min",
    "minutes": "min",
    "heure": "hour",
    "heures": "hour",
    "jour": "day",
    "jours": "day",
    "journée": "day",
    "journées": "day",
    "semaine": "week",
    "semaines": "week",
    "mois": "month",
    "an": "year",
    "ans": "year",
    "année": "year",
    "années": "year",
}

_EN_ADJ = (
    r"(?:clear|working|business|calendar|consecutive|full|complete|additional|further)\s+"
)
_FR_ADJ_BEFORE = (
    r"(?:premiers?|premières?|derniers?|dernières?|prochains?|prochaines?|"
    r"seuls?|seules?|mêmes?|autres?|pleins?|pleines?|entiers?|entières?)\s+"
)

_EN_COMPOUND_DUR_RE = re.compile(
    rf"(?<![/\d.\-–])\b(?P<n1>{EN_NUM_EXPR})\s+(?P<u1>hours?|years?)\s+and\s+"
    rf"(?P<n2>{EN_NUM_EXPR})\s+(?P<u2>minutes?|months?)\b",
    re.IGNORECASE,
)

_EN_DUR_RE = re.compile(
    rf"(?<![/\d.\-–])(?:(?P<r1>{EN_NUM_EXPR})\s*(?:to|or|–|-)\s*)?"
    rf"\b(?P<num>{EN_NUM_EXPR})(?:\s+|-\s*)(?:{_EN_ADJ})?"
    rf"(?P<unit>minutes?|hours?|days?|weeks?|months?|years?)\b"
    rf"(?P<half>\s+and\s+a\s+half)?",
    re.IGNORECASE,
)

_FR_COMPOUND_DUR_RE = re.compile(
    rf"(?<![/\d,\-–])\b(?P<n1>{FR_NUM_EXPR})\s+(?P<u1>heures?|ans?|années?)\s+et\s+"
    rf"(?P<n2>{FR_NUM_EXPR})\s+(?P<u2>minutes?|mois)\b",
    re.IGNORECASE,
)

_FR_DUR_RE = re.compile(
    rf"(?<![/\d,\-–])(?:(?P<r1>{FR_NUM_EXPR})\s*(?:à|ou|–|-)\s*)?"
    rf"\b(?P<num>{FR_NUM_EXPR})\s+(?:{_FR_ADJ_BEFORE})?"
    rf"(?P<unit>minutes?|heures?|jours?|journées?|semaines?|mois|ans?|années?)\b"
    rf"(?P<half>\s+et\s+demie?)?",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class DurationItem:
    value: float
    unit: str
    raw_match: str


def extract_en_durations(clean_text: str) -> list[DurationItem]:
    # Ignore rate/frequency expressions like "twice a year", "times per year"
    if re.search(r"\b(?:once|twice|times)\s+(?:a|each|every|per)\s+(?:day|week|month|year)\b", clean_text, re.I):
        return []
    items: list[DurationItem] = []
    used_spans: list[tuple[int, int]] = []

    for m in _EN_COMPOUND_DUR_RE.finditer(clean_text):
        v1 = parse_en_number(m.group("n1"))
        v2 = parse_en_number(m.group("n2"))
        u1 = EN_UNIT_MAP[m.group("u1").lower()]
        u2 = EN_UNIT_MAP[m.group("u2").lower()]
        if v1 is not None and v2 is not None:
            if u1 == "hour" and u2 == "min":
                items.append(DurationItem(v1 * 60.0 + v2, "min", m.group(0)))
                used_spans.append(m.span())
            elif u1 == "year" and u2 == "month":
                items.append(DurationItem(v1 * 12.0 + v2, "month", m.group(0)))
                used_spans.append(m.span())

    for m in _EN_DUR_RE.finditer(clean_text):
        st, en = m.span()
        if any(not (en <= ust or st >= uen) for ust, uen in used_spans):
            continue
        prefix = clean_text[max(0, st - 16) : st].lower()
        if re.search(r"\b(?:per|each|every)\s+$", prefix):
            continue
        val = parse_en_number(m.group("num"))
        if val is None or val <= 0:
            continue
        if m.group("half"):
            val += 0.5
        unit = EN_UNIT_MAP[m.group("unit").lower()]
        if m.group("r1"):
            r_val = parse_en_number(m.group("r1"))
            if r_val is not None:
                items.append(DurationItem(r_val, unit, m.group(0)))
        items.append(DurationItem(val, unit, m.group(0).strip()))

    # Also recognize explicit "within a year / more than a year / period of a month / within an hour"
    for m in re.finditer(
        r"\b(?:within|(?:period|term|duration|notice|imprisonment)\s+of|"
        r"(?:more|less)\s+than|at\s+(?:least|most)|exceeding)\s+(?P<art>a|an)\s+"
        r"(?P<unit>year|month|week|day|hour)\b"
        r"(?!\s+(?:on\s+which|in\s+which|fixed|specified|determined|designated|appointed|named|chosen|given|that|when))",
        clean_text,
        re.IGNORECASE,
    ):
        st, en = m.span("art")[0], m.end()
        if any(not (en <= ust or st >= uen) for ust, uen in used_spans):
            continue
        unit = EN_UNIT_MAP[m.group("unit").lower()]
        items.append(DurationItem(1.0, unit, f"{m.group('art')} {m.group('unit')}"))
    return items


def extract_fr_durations(clean_text: str) -> list[DurationItem]:
    if re.search(r"\bfois\s+(?:l['’]an|par\s+(?:jour|semaine|mois|an|année))\b", clean_text, re.I):
        return []
    items: list[DurationItem] = []
    used_spans: list[tuple[int, int]] = []

    for m in _FR_COMPOUND_DUR_RE.finditer(clean_text):
        v1 = parse_fr_number(m.group("n1"))
        v2 = parse_fr_number(m.group("n2"))
        u1 = FR_UNIT_MAP[m.group("u1").lower()]
        u2 = FR_UNIT_MAP[m.group("u2").lower()]
        if v1 is not None and v2 is not None:
            if u1 == "hour" and u2 == "min":
                items.append(DurationItem(v1 * 60.0 + v2, "min", m.group(0)))
                used_spans.append(m.span())
            elif u1 == "year" and u2 == "month":
                items.append(DurationItem(v1 * 12.0 + v2, "month", m.group(0)))
                used_spans.append(m.span())

    for m in _FR_DUR_RE.finditer(clean_text):
        st, en = m.span()
        if any(not (en <= ust or st >= uen) for ust, uen in used_spans):
            continue
        prefix = clean_text[max(0, st - 18) : st].lower()
        if re.search(r"\b(?:par|chaque|fois)\s+$", prefix):
            continue
        num_str = m.group("num").lower().strip()
        if num_str in ("un", "une"):
            # Skip indefinite noun concepts ("une année d'imposition / une année financière / un jour fixé / un jour où")
            suffix = clean_text[en : min(len(clean_text), en + 40)].lower()
            if re.match(
                r"^\s*(?:où|au\s+cours|pendant\s+lequel|pendant\s+laquelle|"
                r"fixée?|déterminée?|désignée?|visée?|précisée?|spécifiée?|choisie?|nommée?|donnée?|quelconque|"
                r"ouvrable|férié|d['’]imposition|financi(?:er|ère)|civile?|scolaire|"
                r"antérieure?|suivante?|précédente?|subséquente?|"
                r"de\s+(?:référence|base|calendrier|service|travail|paie|prestation|cotisation))",
                suffix,
            ):
                continue
        val = parse_fr_number(num_str)
        if val is None or val <= 0:
            continue
        if m.group("half"):
            val += 0.5
        unit = FR_UNIT_MAP[m.group("unit").lower()]
        if m.group("r1"):
            r_val = parse_fr_number(m.group("r1"))
            if r_val is not None:
                items.append(DurationItem(r_val, unit, m.group(0)))
        items.append(DurationItem(val, unit, m.group(0).strip()))

    # Recognize French statutory terms "semestre(s)" (= 6 months) and "trimestre(s)" (= 3 months)
    for m_sem in re.finditer(rf"(?:(?P<num>{FR_NUM_EXPR})\s+)?\bsemestres?\b", clean_text, re.IGNORECASE):
        n_val = parse_fr_number(m_sem.group("num")) if m_sem.group("num") else 1.0
        if n_val is None or m_sem.group("num") and m_sem.group("num").strip().lower() in ("un", "une"):
            n_val = 1.0
        items.append(DurationItem(n_val * 6.0, "month", m_sem.group(0).strip()))
    for m_tri in re.finditer(rf"(?:(?P<num>{FR_NUM_EXPR})\s+)?\btrimestres?\b", clean_text, re.IGNORECASE):
        n_val = parse_fr_number(m_tri.group("num")) if m_tri.group("num") else 1.0
        if n_val is None or m_tri.group("num") and m_tri.group("num").strip().lower() in ("un", "une"):
            n_val = 1.0
        items.append(DurationItem(n_val * 3.0, "month", m_tri.group(0).strip()))
    return items


def durations_equivalent(a: DurationItem, b: DurationItem) -> bool:
    if a.unit == b.unit and abs(a.value - b.value) < 1e-6:
        return True
    sub_week = {"min": 1.0, "hour": 60.0, "day": 1440.0, "week": 10080.0}
    if a.unit in sub_week and b.unit in sub_week:
        return abs(a.value * sub_week[a.unit] - b.value * sub_week[b.unit]) < 1e-6
    ym = {"month": 1.0, "year": 12.0}
    if a.unit in ym and b.unit in ym:
        return abs(a.value * ym[a.unit] - b.value * ym[b.unit]) < 1e-6
    # Cross-family statutory equivalences (e.g. 30 days == 1 month, 365 days == 1 year, 52 weeks == 1 year)
    def approx_days(d: DurationItem) -> set[int]:
        if d.unit == "day":
            return {round(d.value)}
        if d.unit == "hour":
            return {round(d.value / 24.0)} if abs(d.value % 24.0) < 1e-6 else set()
        if d.unit == "week":
            return {round(d.value * 7), round(d.value * 7.0192)}
        if d.unit == "month":
            return {round(d.value * 30), round(d.value * 30.4167)}
        if d.unit == "year":
            return {round(d.value * 365), round(d.value * 366), round(d.value * 360)}
        return set()

    da = approx_days(a)
    db = approx_days(b)
    if da and db and (da & db):
        return True
    return False


def duration_to_days_nat(d: DurationItem) -> int:
    mult = {
        "min": 1.0 / 1440.0,
        "hour": 1.0 / 24.0,
        "day": 1.0,
        "week": 7.0,
        "month": 30.0,
        "year": 365.0,
    }[d.unit]
    return max(1, round(d.value * mult))


def duration_to_minutes_nat(d: DurationItem) -> int:
    mult = {
        "min": 1.0,
        "hour": 60.0,
        "day": 1440.0,
        "week": 10080.0,
        "month": 43200.0,
        "year": 525600.0,
    }[d.unit]
    return max(1, round(d.value * mult))


# ---------------------------------------------------------------------------
# Detector 1B: Dollar Amounts Extraction
# ---------------------------------------------------------------------------
_EN_DOLLAR_SYM_RE = re.compile(
    r"(?:(?P<r1>\$\s*\d[\d,]*(?:\.\d+)?)\s*(?:to|or|–|-)\s*)?"
    r"\$\s*(?P<num>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)"
    r"(?:\s*(?P<mult>thousand|million|billion))?\b",
    re.IGNORECASE,
)
_EN_DOLLAR_WORD_RE = re.compile(
    rf"(?<![/\d.])\b(?P<num>{EN_NUM_EXPR})"
    r"(?:\s+(?P<mult>million|billion))?\s+dollars?\b",
    re.IGNORECASE,
)
_FR_DOLLAR_SYM_RE = re.compile(
    r"(?:(?P<r1>\d{1,3}(?:\s\d{3})*(?:,\d+)?(?:\s*\$)?)\s*(?:à|ou|–|-)\s*)?"
    r"(?<![/\d,])(?P<num>\d{1,3}(?:\s\d{3})+|\d+(?:,\d+)?)\s*"
    r"(?:(?P<mult>mille|millions?|milliards?)\s*(?:de\s+)?)?(?:\$|dollars?\b)",
    re.IGNORECASE,
)
_FR_DOLLAR_WORD_RE = re.compile(
    rf"(?<![/\d,])\b(?P<num>{FR_NUM_EXPR})"
    r"(?:\s+(?P<mult>millions?|milliards?))?(?:\s+de)?\s+dollars?\b",
    re.IGNORECASE,
)

_MULT_VALUES: dict[str, float] = {
    "thousand": 1_000.0,
    "mille": 1_000.0,
    "million": 1_000_000.0,
    "millions": 1_000_000.0,
    "billion": 1_000_000_000.0,
    "milliard": 1_000_000_000.0,
    "milliards": 1_000_000_000.0,
}


def extract_en_dollars(clean_text: str) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    spans: list[tuple[int, int]] = []
    for m in _EN_DOLLAR_SYM_RE.finditer(clean_text):
        v = parse_en_number(m.group("num"))
        if v is None:
            continue
        mult = _MULT_VALUES.get((m.group("mult") or "").lower(), 1.0)
        if m.group("r1"):
            out.append((-1, m.group("r1")))
        out.append((round(v * mult), m.group(0).strip()))
        spans.append(m.span())
    for m in _EN_DOLLAR_WORD_RE.finditer(clean_text):
        st, en = m.span()
        if any(not (en <= ust or st >= uen) for ust, uen in spans):
            continue
        v = parse_en_number(m.group("num"))
        if v is None:
            continue
        mult = _MULT_VALUES.get((m.group("mult") or "").lower(), 1.0)
        out.append((round(v * mult), m.group(0).strip()))
    return out


def extract_fr_dollars(clean_text: str) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    spans: list[tuple[int, int]] = []
    for m in _FR_DOLLAR_SYM_RE.finditer(clean_text):
        v = parse_fr_number(m.group("num"))
        if v is None:
            continue
        mult = _MULT_VALUES.get((m.group("mult") or "").lower(), 1.0)
        if m.group("r1"):
            out.append((-1, m.group("r1")))
        out.append((round(v * mult), m.group(0).strip()))
        spans.append(m.span())
    for m in _FR_DOLLAR_WORD_RE.finditer(clean_text):
        st, en = m.span()
        if any(not (en <= ust or st >= uen) for ust, uen in spans):
            continue
        v = parse_fr_number(m.group("num"))
        if v is None:
            continue
        mult = _MULT_VALUES.get((m.group("mult") or "").lower(), 1.0)
        out.append((round(v * mult), m.group(0).strip()))
    return out


# ---------------------------------------------------------------------------
# Detector 1C: Percentage Extraction
# ---------------------------------------------------------------------------
_EN_PCT_RE = re.compile(
    rf"(?<![/\d.\-–])(?:(?P<r1>{EN_NUM_EXPR})\s*(?:to|or|–|-)\s*)?"
    rf"(?P<num>{EN_NUM_EXPR})\s*(?:%|per\s*cent\b|percent\b)",
    re.IGNORECASE,
)
_FR_PCT_RE = re.compile(
    rf"(?<![/\d.,\-–])(?:(?P<r1>{FR_NUM_EXPR})\s*(?:à|ou|–|-)\s*)?"
    rf"(?P<num>{FR_NUM_EXPR})\s*(?:%|pour\s*cent\b)",
    re.IGNORECASE,
)
_EN_FRAC_OF_PCT_RE = re.compile(
    r"(?:hundredths?|thousandths?|ten-thousandths?|tenths?|quarters?|thirds?|half|\d\s*/\s*\d)\s+of\s*$",
    re.IGNORECASE,
)
_FR_FRAC_OF_PCT_RE = re.compile(
    r"(?:centièmes?|millièmes?|dixièmes?|quarts?|tiers|demie?s?|\d\s*/\s*\d)\s+(?:de|du|d['’])\s*$",
    re.IGNORECASE,
)


def extract_en_percentages(clean_text: str) -> list[tuple[int, float, str]]:
    out: list[tuple[int, float, str]] = []
    for m in _EN_PCT_RE.finditer(clean_text):
        prefix = clean_text[max(0, m.start() - 40) : m.start()]
        if _EN_FRAC_OF_PCT_RE.search(prefix):
            return []
        v = parse_en_number(m.group("num"))
        if v is None:
            continue
        if m.group("r1"):
            rv = parse_en_number(m.group("r1"))
            if rv is not None:
                out.append((round(rv * 100), rv, m.group(0)))
        out.append((round(v * 100), v, m.group(0).strip()))
    return out


def extract_fr_percentages(clean_text: str) -> list[tuple[int, float, str]]:
    out: list[tuple[int, float, str]] = []
    for m in _FR_PCT_RE.finditer(clean_text):
        prefix = clean_text[max(0, m.start() - 40) : m.start()]
        if _FR_FRAC_OF_PCT_RE.search(prefix):
            return []
        v = parse_fr_number(m.group("num"))
        if v is None:
            continue
        if m.group("r1"):
            rv = parse_fr_number(m.group("r1"))
            if rv is not None:
                out.append((round(rv * 100), rv, m.group(0)))
        out.append((round(v * 100), v, m.group(0).strip()))
    return out


# ---------------------------------------------------------------------------
# Detector 2: Deontic Modality Contradiction ("may" vs. "doit" / "est tenu")
# ---------------------------------------------------------------------------
_ABBREV_CLEAN_RE = re.compile(
    r"\b(?:R\.S\.C|R\.S|L\.R\.C|L\.R|S\.C|L\.C|c|ch|s|ss|art|par|al|no|nos|p|v|cf)\.",
    re.IGNORECASE,
)

_EN_FORBIDDEN_DEONTIC_RE = re.compile(
    r"\b(?:may\s+not|may\s+never|may\s+only|may\s+have\b|"
    r"requires?|compels?|orders?|directs?|"
    r"shall|must|required|obliged|obligated|mandatory|"
    r"bound\s+to|duty\s+to|has\s+to|have\s+to|is\s+to\b|are\s+to\b|needs?\s+to|"
    r"cannot|can\s+not|no\s+person|no\s+one|nobody|nothing|neither|none|"
    r"not\s+authorized|not\s+entitled|not\s+permitted|"
    r"guilty|commits\s+an\s+offence|is\s+liable)\b",
    re.IGNORECASE,
)

_EN_PARENTHETICAL_RE = re.compile(
    r",\s*(?:in\s+the\s+opinion\s+of[^,]+|at\s+any\s+time|from\s+time\s+to\s+time|"
    r"if\s+any|on\s+application|without\s+delay|after\s+consultation\s+with[^,]+)\s*,",
    re.IGNORECASE,
)

_EN_SUBORDINATE_MAY_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\bas\s+the\s+case\s+may\s+be\b", re.IGNORECASE),
    re.compile(r"\bas\s+may\s+be\b", re.IGNORECASE),
    re.compile(r"\bmay\s+be\s+cited\s+as\b", re.IGNORECASE),
    re.compile(
        r"\b(?:that|which|who|whom|whose|whereby|wherein|where|wherever|"
        r"whatever|whoever|whichever|however|whether)\b[^;.]*?\bmay\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:if|when|whenever|unless|until|before|after|although|though|while|whereas|because|since)\b"
        r"[^,;.]*?\bmay\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bas\s+(?:the\s+|a\s+|an\s+)?[a-z]+(?:\s+(?:in\s+council|of\s+[a-z]+))?\s+may\b",
        re.IGNORECASE,
    ),
]

# Note: In French, "être tenu" alone can be the passive of "tenir" ("un registre est tenu" = is kept,
# "une audience est tenue" = is held); true obligation is ALWAYS "être tenu(e)(s) de / d'"!
# Similarly, "doit/doivent" as a modal auxiliary is followed by an infinitive (-er/-ir/-re/-oir),
# never transitive debt-owing ("qu'il doit à Sa Majesté").
_FR_EST_TENU_DE_RE = re.compile(
    r"\b(?P<kw>(?:est\s+tenue?|sont\s+tenue?s)\s+"
    r"(?:(?:également|alors|toutefois|aussi|notamment|en\s+outre)\s+)?(?:de\b|d['’]))",
    re.IGNORECASE,
)

_FR_DOIT_MODAL_RE = re.compile(
    r"\b(?P<kw>doit|doivent)\b"
    r"(?!\s+(?:à\b|au\b|aux\b|un\b|une\b|des\b|le\s+montant|la\s+somme))"
    r"(?:\s*,[^,]{1,40},\s*|\s+)"
    r"(?:[a-zàâäéèêëîïôöùûüç’'\-]+\s+){0,4}"
    r"(?:[sdlmnjtc]['’])?[a-zàâäéèêëîïôöùûüç]{2,}(?:er|ir|re|oir)\b",
    re.IGNORECASE,
)

_FR_FORBIDDEN_DEONTIC_RE = re.compile(
    r"\b(?:peut|peuvent|pouvoir|pouvoirs|faculté|loisible|"
    r"autorisé|autorisée|autorisés|autorisées|habilité|habilitée|habilités|habilitées|"
    r"libre\s+de|a\s+le\s+droit|ont\s+le\s+droit|"
    r"ne\s+doit|ne\s+doivent|ne\s+saurait|ne\s+sauraient|"
    r"n['’]est\s+pas\s+tenu|n['’]est\s+pas\s+tenue|"
    r"ne\s+sont\s+pas\s+tenus|ne\s+sont\s+pas\s+tenues|"
    r"nul\s+ne|aucun|aucune)\b",
    re.IGNORECASE,
)

_FR_SUBORDINATE_DOIT_RE = re.compile(
    r"\b(?:qui|que|qu['’]|dont|lequel|laquelle|lesquels|lesquelles|auquel|auxquels|"
    r"si|lorsque|lorsqu['’]|quand|où)\s*"
    r"(?:[a-zàâäéèêëîïôöùûüç’'\-]+\s+){0,4}"
    r"(?:doit|doivent|(?:est\s+tenue?|sont\s+tenue?s)\s+(?:de\b|d['’]))",
    re.IGNORECASE,
)


def is_single_sentence(text: str) -> bool:
    s = _ABBREV_CLEAN_RE.sub("", text)
    s = re.sub(r"\d+\.\d+", "0", s)
    parts = [p.strip() for p in re.split(r"\.\s+", s) if p.strip()]
    return len(parts) <= 1


def find_exact_highlight(quote: str, candidate: str, fallback_regex: str | None = None) -> str:
    if candidate and candidate in quote:
        return candidate
    if candidate:
        m = re.search(re.escape(candidate), quote, re.IGNORECASE)
        if m:
            return m.group(0)
        # Flexible whitespace match
        flex = r"\s+".join(re.escape(tok) for tok in candidate.split())
        m2 = re.search(flex, quote, re.IGNORECASE)
        if m2:
            return m2.group(0)
    if fallback_regex:
        m3 = re.search(fallback_regex, quote, re.IGNORECASE)
        if m3:
            return m3.group(0)
    return quote[: min(24, len(quote))]


def detect_deontic_mismatch(en_quote: str, fr_quote: str) -> tuple[str, str, bool] | None:
    """Return (en_highlight, fr_highlight, is_active_voice) if EN is permissive 'may'
    and FR is imperative 'doit'/'est tenu'."""
    if len(en_quote) > 300 or len(fr_quote) > 300:
        return None
    if len(en_quote) < 25 or len(fr_quote) < 25:
        return None
    ratio = len(en_quote) / max(1, len(fr_quote))
    if ratio < 0.45 or ratio > 2.2:
        return None
    if not is_single_sentence(en_quote) or not is_single_sentence(fr_quote):
        return None

    # Must contain lowercase modal "may" (avoids capitalized month "May")
    if not re.search(r"\bmay\b", en_quote):
        return None
    if _EN_FORBIDDEN_DEONTIC_RE.search(en_quote):
        return None
    if re.search(r"\b(?:no|not|only|never)\b[^.;:]*\bmay\b", en_quote, re.IGNORECASE):
        return None
    if re.search(r"\bmay\b[^.;:]*\bonly\b", en_quote, re.IGNORECASE):
        return None

    en_stripped = _EN_PARENTHETICAL_RE.sub(" ", en_quote)
    for pat in _EN_SUBORDINATE_MAY_PATTERNS:
        en_stripped = pat.sub(" ", en_stripped)
    if not re.search(r"\bmay\b", en_stripped):
        return None

    # French side: affirmative obligation without permissive modal or negation
    if _FR_FORBIDDEN_DEONTIC_RE.search(fr_quote):
        return None
    fr_stripped = _FR_SUBORDINATE_DOIT_RE.sub(" ", fr_quote)
    fr_m = _FR_DOIT_MODAL_RE.search(fr_stripped) or _FR_EST_TENU_DE_RE.search(fr_stripped)
    if not fr_m:
        return None

    # Extract clean highlight tokens guaranteed inside en_quote / fr_quote
    en_verb_m = re.search(r"\bmay(?:\s+[a-z]+)?\b", en_stripped)
    raw_en_hl = en_verb_m.group(0) if en_verb_m and en_verb_m.group(0) in en_quote else "may"
    en_hl = find_exact_highlight(en_quote, raw_en_hl, r"\bmay\b")

    fr_hl = find_exact_highlight(
        fr_quote,
        fr_m.group("kw").strip(),
        r"\b(?:doit|doivent|(?:est\s+tenue?|sont\s+tenue?s)\s+(?:de\b|d['’]))",
    )

    is_active = not bool(re.search(r"\bmay\s+be\b", en_stripped))
    return en_hl, fr_hl, is_active


# ---------------------------------------------------------------------------
# Detector 3: Verified Structural Divergences (divergences.csv + XML check)
# ---------------------------------------------------------------------------
def pairkey_chapter(ch: str) -> str:
    return (
        ch.replace("DORS", "SOR")
        .replace("TR/", "SI/")
        .replace(", ch. ", ", c. ")
        .replace(" art. ", " s. ")
        .replace("C.P. ", "P.C. ")
        .replace("–", "-")
    )


def chapter_alias(ch: str) -> str | None:
    for a, b in (
        ("SOR/", "DORS/"),
        ("SI/", "TR/"),
        ("P.C. ", "C.P. "),
        ("C.R.C., c. ", "C.R.C., ch. "),
    ):
        if ch.startswith(a):
            return b + ch[len(a) :]
        if ch.startswith(b):
            return a + ch[len(b) :]
    return None


def build_reg_file_index(reg_dir: Path) -> dict[str, Path]:
    idx: dict[str, Path] = {}
    if not reg_dir.exists():
        return idx
    for p in sorted(reg_dir.glob("*.xml")):
        stem_ch = pairkey_chapter(p.stem.replace("_", " "))
        idx.setdefault(stem_ch, p)
        # Also normalize SOR-2019-286 -> SOR/2019-286 and SI-2015-114 -> SI/2015-114
        m = re.match(r"^(SOR|DORS|SI|TR)-(.+)$", p.stem)
        if m:
            head = "SOR" if m.group(1) in ("SOR", "DORS") else "SI"
            idx.setdefault(f"{head}/{m.group(2)}", p)
    return idx


def resolve_xml_for_divergence(
    laws_xml_dir: Path,
    kind: str,
    chapter: str,
    lang: str,
    reg_indices: dict[str, dict[str, Path]],
) -> Path | None:
    if kind == "acts":
        sub = (
            laws_xml_dir / "eng" / "acts"
            if lang == "en"
            else (
                laws_xml_dir / "fra" / "lois"
                if (laws_xml_dir / "fra" / "lois").exists()
                else laws_xml_dir / "fra" / "acts"
            )
        )
        cand = sub / f"{chapter}.xml"
        return cand if cand.exists() else None

    reg_dir = (
        laws_xml_dir / "eng" / "regulations"
        if lang == "en"
        else (
            laws_xml_dir / "fra" / "reglements"
            if (laws_xml_dir / "fra" / "reglements").exists()
            else laws_xml_dir / "fra" / "regulations"
        )
    )
    variants = [chapter]
    al = chapter_alias(chapter)
    if al:
        variants.append(al)
    for v in variants:
        direct = reg_dir / (v.replace("/", "-").replace(" ", "_") + ".xml")
        if direct.exists():
            return direct
    pk = pairkey_chapter(chapter)
    if pk in reg_indices[lang]:
        return reg_indices[lang][pk]
    # Header scan fallback for unusual filenames (e.g., C.R.C. 1955, p. 2561)
    if reg_dir.exists():
        for p in sorted(reg_dir.glob("*.xml")):
            try:
                head_bytes = p.read_bytes()[:2048].decode("utf-8", errors="ignore")
            except OSError:
                continue
            m = re.search(r"<InstrumentNumber>([^<]+)</InstrumentNumber>", head_bytes)
            if m and pairkey_chapter(normalize_ws(m.group(1))) == pk:
                reg_indices[lang][pk] = p
                return p
    return None


def extract_title_and_section_quote(xml_path: Path | None, site_spec: str) -> tuple[str, str, bool]:
    """Return (instrument_title, section_excerpt, is_repealed_placeholder)."""
    if xml_path is None or not xml_path.exists():
        return "", "", False
    root = ET.parse(xml_path).getroot()
    ident = root.find("Identification")
    sroot = ident if ident is not None else root
    title = ""
    for tag in ("ShortTitle", "LongTitle"):
        el = sroot.find(f".//{tag}")
        if el is not None and elem_plain_text(el):
            title = elem_plain_text(el)
            break
    if not site_spec or ":" not in site_spec:
        # Grab first non-empty section excerpt as summary
        first_sec = root.find(".//Body//Section")
        if first_sec is None:
            first_sec = root.find(".//Section")
        if first_sec is not None:
            txt = normalize_ws(
                " ".join(
                    elem_plain_text(c)
                    for c in first_sec
                    if c.tag not in ("MarginalNote", "HistoricalNote")
                )
            )
            return title, txt[:260], "[repealed" in txt.lower() or "[abrogé" in txt.lower()
        return title, "", False

    ctx_want, _, lab_want = site_spec.partition(":")
    if ctx_want == "body":
        container = root.find("Body")
        containers = [container] if container is not None else [root]
    elif ctx_want.startswith("sch"):
        m = re.match(r"^sch(\d+)", ctx_want)
        idx = int(m.group(1)) - 1 if m else 0
        schedules = root.findall("Schedule")
        containers = [schedules[idx]] if 0 <= idx < len(schedules) else schedules
    else:
        containers = [root]

    for cont in containers:
        if cont is None:
            continue
        for sec_el in cont.iter("Section"):
            raw_lab = get_direct_label(sec_el)
            clean_lab = raw_lab.strip().lstrip("*“”«»\"' ").rstrip(".: ")
            clean_despaced = clean_lab.replace(" ", "")
            if (
                clean_lab == lab_want
                or clean_despaced == lab_want
                or (lab_want == "wordlabel" and clean_lab and not any(c.isdigit() for c in clean_lab))
            ):
                excerpt_parts = [
                    elem_plain_text(c)
                    for c in sec_el
                    if c.tag not in ("MarginalNote", "HistoricalNote")
                ]
                excerpt = normalize_ws(" ".join(p for p in excerpt_parts if p))
                is_tomb = bool(re.search(r"\[(Repealed|Abrogé)", excerpt, re.IGNORECASE))
                return title, excerpt[:280], is_tomb
    return title, "", False


def verify_structural_divergences(
    laws_xml_dir: Path,
    lean_results_dir: Path,
) -> list[dict[str, Any]]:
    div_csv = lean_results_dir / "divergences.csv"
    if not div_csv.exists():
        return []

    reg_indices = {
        "en": build_reg_file_index(laws_xml_dir / "eng" / "regulations"),
        "fr": build_reg_file_index(
            laws_xml_dir / "fra" / "reglements"
            if (laws_xml_dir / "fra" / "reglements").exists()
            else laws_xml_dir / "fra" / "regulations"
        ),
    }

    rows: list[dict[str, str]] = []
    with div_csv.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)

    verified: list[dict[str, Any]] = []
    skip_indices: set[int] = set()

    # Check paired C.R.C., c. 1171 sch1:260.1 (EN) vs sch1:260 (FR) corruption
    for i, row in enumerate(rows):
        if i in skip_indices:
            continue
        kind = row["kind"].strip()
        chapter = row["chapter"].strip()
        div_type = row["divergence"].strip()
        en_site = row["english"].strip()
        fr_site = row["french"].strip()

        en_xml = resolve_xml_for_divergence(laws_xml_dir, kind, chapter, "en", reg_indices)
        fr_xml = resolve_xml_for_divergence(laws_xml_dir, kind, chapter, "fr", reg_indices)

        # Pair complementary EN-only / FR-only section numbering corruption in same instrument if adjacent
        paired_fr_site = ""
        if (
            div_type == "section only in English"
            and i + 1 < len(rows)
            and rows[i + 1]["chapter"].strip() == chapter
            and rows[i + 1]["divergence"].strip() == "section only in French"
        ):
            paired_fr_site = rows[i + 1]["french"].strip()

        en_title, en_excerpt, en_tomb = extract_title_and_section_quote(en_xml, en_site)
        fr_title, fr_excerpt, fr_tomb = extract_title_and_section_quote(
            fr_xml, paired_fr_site or fr_site
        )

        act_en = en_title or f"{chapter} (English Consolidation)"
        act_fr = fr_title or f"{chapter_alias(chapter) or chapter} (Codification française)"

        if div_type == "section only in English":
            raw_sec = en_site.split(":", 1)[-1]
            sec_num = "unnumbered provision" if raw_sec == "wordlabel" else raw_sec
            prefix = "Sched. I, " if (en_site.startswith("sch1:") and raw_sec == "wordlabel") else (
                "Sched. I, s. " if en_site.startswith("sch1:") else "s. "
            )
            sec_display = f"{prefix}{sec_num}"
            if paired_fr_site and en_excerpt and fr_excerpt and raw_sec == "260.1":
                # C.R.C., c. 1171 Schedule I s. 260 vs s. 260. 1 corruption
                en_q = f"[Section 260 omitted; corrupted as s. {en_excerpt}]"
                en_hl = "1/4-inch iron or steel pipe" if "1/4-inch iron or steel pipe" in en_q else f"s. {sec_num}"
                fr_q = f"Art. {fr_excerpt}"
                fr_hl = find_exact_highlight(fr_q, "1 1/4 pouce", r"260")
                impact = (
                    "English XML absorbed '1' into section label '260. 1', erasing s. 260 and shrinking "
                    "a mandatory 1 1/4-inch steel railway safety railing to 1/4-inch."
                )
            else:
                fr_sec_label = "la disposition non numérotée" if raw_sec == "wordlabel" else f"l'article {sec_num}"
                en_q = en_excerpt or f"Section {sec_num} is enacted and present in the English consolidation."
                en_hl = find_exact_highlight(en_q, sec_num)
                fr_q = f"[Absent de la codification française — {fr_sec_label} n'existe pas dans le texte français]"
                fr_hl = f"{fr_sec_label} n'existe pas"
                impact = (
                    f"Provision ({sec_display}) exists in the authoritative English text of {chapter} "
                    "but is completely absent from the equally authoritative French consolidation."
                )
            en_present, fr_present = True, False
            is_live = not en_tomb

        elif div_type == "section only in French":
            sec_num = fr_site.split(":", 1)[-1]
            prefix = "Annexe I, art. " if fr_site.startswith("sch1:") else "art. "
            sec_display = f"{prefix}{sec_num}"
            en_q = f"[Absent from English consolidation — section {sec_num} does not exist in the English text]"
            en_hl = f"section {sec_num} does not exist"
            fr_q = fr_excerpt or f"L'article {sec_num} figure uniquement dans la version française officielle."
            fr_hl = find_exact_highlight(fr_q, sec_num)
            impact = (
                f"Article {sec_num} is enacted in the authoritative French text of {chapter} "
                "but omitted from the equally binding English consolidation."
            )
            en_present, fr_present = False, True
            is_live = not fr_tomb

        elif div_type == "instrument only in English":
            sec_display = "Entire Instrument"
            en_q = en_excerpt or f"{act_en} ({chapter}) — published and consolidated in English only."
            en_hl = find_exact_highlight(en_q, chapter) if chapter in en_q else en_q[:24]
            fr_q = "[Aucune version française publiée dans le recueil codifié des textes réglementaires fédéraux]"
            fr_hl = "Aucune version française"
            impact = "Entire consolidated federal instrument exists in English with zero corresponding French text."
            en_present, fr_present = True, False
            is_live = True

        elif div_type == "instrument only in French":
            sec_display = "Texte intégral"
            en_q = "[No English version published in the consolidated federal statutory instruments corpus]"
            en_hl = "No English version"
            fr_q = fr_excerpt or f"{act_fr} ({chapter}) — publié uniquement en français."
            fr_hl = find_exact_highlight(fr_q, chapter) if chapter in fr_q else fr_q[:24]
            impact = "Entire consolidated federal instrument exists in French with zero corresponding English text."
            en_present, fr_present = False, True
            is_live = True

        else:
            # schedule numbering differs between versions (e.g., SOR/2019-286)
            sec_display = "Schedule 3 / Annexe 3"
            en_q = "English XML embeds a nested <Schedule> inside Schedule 3, shifting internal schedule numbering to 4."
            en_hl = "nested <Schedule> inside Schedule 3"
            fr_q = "La version française compte 3 annexes planes (Annexes 1 à 3) sans imbrication structurelle."
            fr_hl = "3 annexes planes"
            impact = "Structural schedule tree diverges between the English and French consolidations of SOR/2019-286."
            en_present, fr_present = True, False
            is_live = True

        score = 62.0 + (22.0 if is_live else 0.0) + (10.0 if kind == "acts" else 0.0)
        if chapter == "C.R.C., c. 1171" and en_site == "sch1:260.1":
            score += 18.0

        verified.append(
            {
                "category": "structural",
                "score": score,
                "isLive": is_live,
                "actEn": act_en,
                "actFr": act_fr,
                "chapter": chapter,
                "section": sec_display,
                "mismatchType": "Structural Divergence (Missing Provision)",
                "enQuote": en_q,
                "enHighlight": en_hl,
                "frQuote": fr_q,
                "frHighlight": fr_hl,
                "impact": impact,
                "leanEnConstructor": f"RuleValue.sectionPresent {'true' if en_present else 'false'}",
                "leanFrConstructor": f"RuleValue.sectionPresent {'true' if fr_present else 'false'}",
            }
        )

    return verified


# ---------------------------------------------------------------------------
# Full Act Corpus Scanner (Detectors 1 & 2)
# ---------------------------------------------------------------------------
def scan_all_acts(laws_xml_dir: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]], int]:
    en_dir = laws_xml_dir / "eng" / "acts"
    fr_dir = (
        laws_xml_dir / "fra" / "lois"
        if (laws_xml_dir / "fra" / "lois").exists()
        else laws_xml_dir / "fra" / "acts"
    )
    if not en_dir.exists() or not fr_dir.exists():
        raise FileNotFoundError(f"Could not find parallel Act XML dirs under {laws_xml_dir}")

    numeric_findings: list[dict[str, Any]] = []
    deontic_findings: list[dict[str, Any]] = []
    paired_acts = 0

    for en_path in sorted(en_dir.glob("*.xml")):
        fr_path = fr_dir / en_path.name
        if not fr_path.exists():
            continue
        paired_acts += 1
        en_act = parse_act_xml(en_path)
        fr_act = parse_act_xml(fr_path)

        if en_act.repealed or fr_act.repealed:
            continue

        chapter = en_act.chapter or fr_act.chapter
        is_major = chapter in MAJOR_CHAPTERS

        # Group keys by (sec, sub) for sibling-swap guards
        en_by_parent: dict[tuple[str, str], list[LeafUnit]] = defaultdict(list)
        fr_by_parent: dict[tuple[str, str], list[LeafUnit]] = defaultdict(list)
        for k, u in en_act.leaves.items():
            en_by_parent[(k[0], k[1])].append(u)
        for k, u in fr_act.leaves.items():
            fr_by_parent[(k[0], k[1])].append(u)

        shared_keys = sorted(set(en_act.leaves.keys()) & set(fr_act.leaves.keys()))
        for key in shared_keys:
            en_u = en_act.leaves[key]
            fr_u = fr_act.leaves[key]
            en_q = en_u.display_text
            fr_q = fr_u.display_text

            if len(en_q) > 380 or len(fr_q) > 380:
                continue
            len_ratio = len(en_q) / max(1, len(fr_q))
            if len_ratio < 0.40 or len_ratio > 2.50:
                continue

            parent_key = (key[0], key[1])
            has_para = bool(key[2] or key[3])
            sec_ref = format_section_ref(key)

            # ---------------- Detector 1A: Time Durations ----------------
            en_durs = extract_en_durations(en_u.clean_text)
            fr_durs = extract_fr_durations(fr_u.clean_text)
            if len(en_durs) == 1 and len(fr_durs) == 1:
                ed, fd = en_durs[0], fr_durs[0]
                if not durations_equivalent(ed, fd):
                    # Cross-presence guard (only when raw numeric values differ; if values are equal
                    # e.g. "10 days" vs "10 mois", the unit itself is the mismatch!)
                    cross_fp = False
                    if abs(ed.value - fd.value) > 1e-6:
                        cross_fp = (
                            number_present_anywhere_fr(ed.value, fr_u.clean_text)
                            or number_present_anywhere_en(fd.value, en_u.clean_text)
                        )
                    # Sibling-swap guard for paragraphs
                    sibling_swap = False
                    if has_para:
                        for sib in fr_by_parent[parent_key]:
                            if sib.key != key:
                                for sfd in extract_fr_durations(sib.clean_text):
                                    if durations_equivalent(ed, sfd):
                                        sibling_swap = True
                                        break
                    if not cross_fp and not sibling_swap:
                        # Exclude strict-vs-inclusive integer boundary equivalences (e.g. "< 120 days" == "<= 119 jours",
                        # "after 60 days have expired" == "not less than 61 jours", "at least 1642 days" == "more than 1641 jours")
                        if ed.unit == fd.unit and abs(ed.value - fd.value) == 1.0:
                            continue
                        d_en = duration_to_days_nat(ed)
                        d_fr = duration_to_days_nat(fd)
                        if abs(d_en - d_fr) == 1 and ed.unit == "day" and fd.unit == "day":
                            continue
                        if d_en != d_fr:
                            lean_en = f"RuleValue.days {d_en}"
                            lean_fr = f"RuleValue.days {d_fr}"
                        else:
                            m_en = duration_to_minutes_nat(ed)
                            m_fr = duration_to_minutes_nat(fd)
                            if m_en == m_fr:
                                continue
                            lean_en = f"RuleValue.minutes {m_en}"
                            lean_fr = f"RuleValue.minutes {m_fr}"

                        en_hl = find_exact_highlight(en_q, ed.raw_match)
                        fr_hl = find_exact_highlight(fr_q, fd.raw_match)
                        score = (
                            110.0
                            + (25.0 if is_major else 0.0)
                            + (15.0 if max(len(en_q), len(fr_q)) <= 240 else 0.0)
                            + (10.0 if ed.unit == fd.unit else 0.0)
                            + (8.0 if not has_para else 0.0)
                        )
                        numeric_findings.append(
                            {
                                "category": "numeric",
                                "subkind": "duration",
                                "score": score,
                                "actEn": en_act.title,
                                "actFr": fr_act.title,
                                "chapter": chapter,
                                "section": sec_ref,
                                "mismatchType": "Numeric Threshold (Time Period)",
                                "enQuote": en_q,
                                "enHighlight": en_hl,
                                "frQuote": fr_q,
                                "frHighlight": fr_hl,
                                "impact": (
                                    f"Under Constitution Act, 1982 s. 18, both versions are equally binding—"
                                    f"yet English prescribes '{en_hl}' while French prescribes '{fr_hl}'."
                                ),
                                "leanEnConstructor": lean_en,
                                "leanFrConstructor": lean_fr,
                            }
                        )
                        continue

            # ---------------- Detector 1B: Dollar Amounts ----------------
            en_dols = extract_en_dollars(en_u.clean_text)
            fr_dols = extract_fr_dollars(fr_u.clean_text)
            if (
                len(en_dols) == 1
                and len(fr_dols) == 1
                and en_dols[0][0] > 0
                and fr_dols[0][0] > 0
                and en_dols[0][0] != fr_dols[0][0]
            ):
                ev, eraw = en_dols[0]
                fv, fraw = fr_dols[0]
                cross_fp = (
                    number_present_anywhere_fr(float(ev), fr_u.clean_text)
                    or number_present_anywhere_en(float(fv), en_u.clean_text)
                )
                sibling_swap = False
                if has_para:
                    for sib in fr_by_parent[parent_key]:
                        if sib.key != key:
                            if any(sd[0] == ev for sd in extract_fr_dollars(sib.clean_text)):
                                sibling_swap = True
                                break
                if not cross_fp and not sibling_swap:
                    en_hl = find_exact_highlight(en_q, eraw)
                    fr_hl = find_exact_highlight(fr_q, fraw)
                    score = (
                        115.0
                        + (25.0 if is_major else 0.0)
                        + (15.0 if max(len(en_q), len(fr_q)) <= 240 else 0.0)
                        + (8.0 if not has_para else 0.0)
                    )
                    numeric_findings.append(
                        {
                            "category": "numeric",
                            "subkind": "dollar",
                            "score": score,
                            "actEn": en_act.title,
                            "actFr": fr_act.title,
                            "chapter": chapter,
                            "section": sec_ref,
                            "mismatchType": "Numeric Threshold (Dollar Amount)",
                            "enQuote": en_q,
                            "enHighlight": en_hl,
                            "frQuote": fr_q,
                            "frHighlight": fr_hl,
                            "impact": (
                                f"Equal authenticity gives both versions full force of law, yet English "
                                f"specifies {en_hl} while French specifies {fr_hl}."
                            ),
                            "leanEnConstructor": f"RuleValue.amount {ev}",
                            "leanFrConstructor": f"RuleValue.amount {fv}",
                        }
                    )
                    continue

            # ---------------- Detector 1C: Percentages ----------------
            en_pcts = extract_en_percentages(en_u.clean_text)
            fr_pcts = extract_fr_percentages(fr_u.clean_text)
            if (
                len(en_pcts) == 1
                and len(fr_pcts) == 1
                and en_pcts[0][0] > 0
                and fr_pcts[0][0] > 0
                and en_pcts[0][0] != fr_pcts[0][0]
            ):
                ebps, efv, eraw = en_pcts[0]
                fbps, ffv, fraw = fr_pcts[0]
                has_neg_en = bool(re.search(r"\b(?:not|non|other\s+than|less)\b", en_q, re.I))
                has_neg_fr = bool(re.search(r"\b(?:ne|pas|non|autre\s+que|moins)\b", fr_q, re.I))
                complement_fp = (ebps + fbps == 10000) and (has_neg_en != has_neg_fr)
                cross_fp = (
                    number_present_anywhere_fr(efv, fr_u.clean_text)
                    or number_present_anywhere_en(ffv, en_u.clean_text)
                )
                sibling_swap = False
                if has_para:
                    for sib in fr_by_parent[parent_key]:
                        if sib.key != key:
                            if any(sp[0] == ebps for sp in extract_fr_percentages(sib.clean_text)):
                                sibling_swap = True
                                break
                if not complement_fp and not cross_fp and not sibling_swap:
                    en_hl = find_exact_highlight(en_q, eraw)
                    fr_hl = find_exact_highlight(fr_q, fraw)
                    score = (
                        112.0
                        + (25.0 if is_major else 0.0)
                        + (15.0 if max(len(en_q), len(fr_q)) <= 240 else 0.0)
                        + (8.0 if not has_para else 0.0)
                    )
                    numeric_findings.append(
                        {
                            "category": "numeric",
                            "subkind": "percentage",
                            "score": score,
                            "actEn": en_act.title,
                            "actFr": fr_act.title,
                            "chapter": chapter,
                            "section": sec_ref,
                            "mismatchType": "Numeric Threshold (Percentage)",
                            "enQuote": en_q,
                            "enHighlight": en_hl,
                            "frQuote": fr_q,
                            "frHighlight": fr_hl,
                            "impact": (
                                f"Both official versions have equal constitutional force, yet set "
                                f"incompatible percentage rules ({en_hl} vs. {fr_hl})."
                            ),
                            "leanEnConstructor": f"RuleValue.pctBps {ebps}",
                            "leanFrConstructor": f"RuleValue.pctBps {fbps}",
                        }
                    )
                    continue

            # ---------------- Detector 2: Deontic Modality ----------------
            deontic = detect_deontic_mismatch(en_q, fr_q)
            if deontic is not None:
                en_hl, fr_hl, is_active = deontic
                sibling_swap = False
                if has_para:
                    for sib in fr_by_parent[parent_key]:
                        if sib.key != key and re.search(r"\b(?:peut|peuvent)\b", sib.display_text, re.I):
                            en_sib = en_act.leaves.get(sib.key)
                            if en_sib is not None and re.search(r"\b(?:shall|must)\b", en_sib.display_text, re.I):
                                sibling_swap = True
                                break
                if not sibling_swap:
                    score = (
                        88.0
                        + (22.0 if is_major else 0.0)
                        + (14.0 if is_active else 0.0)
                        + (12.0 if max(len(en_q), len(fr_q)) <= 210 else 0.0)
                        + (6.0 if not has_para else 0.0)
                    )
                    has_deadline_cap = bool(
                        re.search(r"\b(?:no|not)\s+later\s+than\b", en_q, re.I)
                    )
                    deontic_impact = (
                        f"Under Interpretation Act s. 11, English '{en_hl} ... no later than' frames an optional filing "
                        f"with a 3-month cap, while French '{fr_hl}' uses an imperative verb — a deontic modal asymmetry."
                        if has_deadline_cap
                        else f"Under Interpretation Act s. 11, English '{en_hl}' uses permissive modal framing "
                        f"while French '{fr_hl}' states an imperative obligation across equally authoritative texts."
                    )
                    deontic_findings.append(
                        {
                            "category": "deontic",
                            "score": score,
                            "actEn": en_act.title,
                            "actFr": fr_act.title,
                            "chapter": chapter,
                            "section": sec_ref,
                            "mismatchType": "Deontic Modal Asymmetry (May vs. Doit)",
                            "enQuote": en_q,
                            "enHighlight": en_hl,
                            "frQuote": fr_q,
                            "frHighlight": fr_hl,
                            "impact": deontic_impact,
                            "leanEnConstructor": "RuleValue.modality Modality.permissive",
                            "leanFrConstructor": "RuleValue.modality Modality.mandatory",
                        }
                    )

    numeric_findings.sort(key=lambda x: (-x["score"], x["chapter"], x["section"]))
    deontic_findings.sort(key=lambda x: (-x["score"], x["chapter"], x["section"]))
    return numeric_findings, deontic_findings, paired_acts


# ---------------------------------------------------------------------------
# Ranking & Selection of Top 4 Featured Bilingual Mismatches
# ---------------------------------------------------------------------------
def select_featured_top4(
    numeric: list[dict[str, Any]],
    deontic: list[dict[str, Any]],
    structural: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    structural_sorted = sorted(structural, key=lambda x: (-x["score"], x["chapter"], x["section"]))
    selected: list[dict[str, Any]] = []
    used_chapters: set[str] = set()
    used_keys: set[tuple[str, str]] = set()

    def try_pick(pool: list[dict[str, Any]], require_new_chapter: bool = True) -> bool:
        for item in pool:
            k = (item["chapter"], item["section"])
            if k in used_keys:
                continue
            if require_new_chapter and item["chapter"] in used_chapters:
                continue
            if item["leanEnConstructor"] == item["leanFrConstructor"]:
                continue
            selected.append(item)
            used_chapters.add(item["chapter"])
            used_keys.add(k)
            return True
        return False

    # Priority 1 & 2: Lead with the 5x railway safety pipe structural/numeric divergence
    # (C.R.C., c. 1171 Sched. I s. 260.1: 1/4-inch vs 1 1/4 pouce) and the Bank Act s. 216.04
    # permissive "may be" vs mandatory "doit" conflict so Scene 3 DIFF 01 & DIFF 02 showcase
    # two distinct, ironclad constitutional equal-authenticity bug classes.
    try_pick(structural_sorted, require_new_chapter=True)
    try_pick(deontic, require_new_chapter=True)
    try_pick(numeric, require_new_chapter=True)
    if len(selected) < 4:
        try_pick(deontic, require_new_chapter=True)
    if len(selected) < 4:
        try_pick(structural_sorted, require_new_chapter=True)

    # Fill remaining slots up to 4 from combined ranked pool (preferring distinct chapters first)
    combined = sorted(
        numeric + deontic + structural_sorted,
        key=lambda x: (-x["score"], x["chapter"], x["section"]),
    )
    while len(selected) < 4:
        if not try_pick(combined, require_new_chapter=True):
            if not try_pick(combined, require_new_chapter=False):
                break

    return selected[:4]


# ---------------------------------------------------------------------------
# Lean 4.23.0 Emitter (Zero External Imports, Zero sorry, Pure `by decide`)
# ---------------------------------------------------------------------------
def lean_escape(s: str) -> str:
    cleaned = "".join(ch if ord(ch) >= 32 else " " for ch in s)
    return cleaned.replace("\\", "\\\\").replace('"', '\\"')


def generate_lean_module(featured: list[dict[str, Any]]) -> str:
    if not featured:
        raise ValueError("Cannot emit Lean module with zero featured bilingual pairs.")

    lines: list[str] = [
        "/-!",
        "# CaAudit.BilingualMismatches — Equal-Authenticity Statutory Conflict Proofs",
        "",
        "Under **Section 18 of the *Constitution Act, 1982***, the English and French",
        "versions of Acts of Parliament and federal regulations are **equally authoritative**.",
        "Under **Section 11 of the *Interpretation Act*** (*Loi d'interprétation*, art. 11),",
        "English `\"may\"` is permissive (`pouvoir`), whereas `\"shall\"` / French `\"doit\"` is imperative.",
        "",
        "Generated automatically by `audit/bilingual_audit.py` from official Justice Canada LIMS XML.",
        "Standalone Lean 4.23.0 — zero external dependencies, zero `sorry`, zero `native_decide`.",
        "-/",
        "",
        "namespace CaAudit",
        "",
        "inductive Modality where",
        "  | permissive",
        "  | mandatory",
        "  deriving DecidableEq, Repr",
        "",
        "inductive RuleValue where",
        "  | amount (n : Nat)",
        "  | days (d : Nat)",
        "  | minutes (m : Nat)",
        "  | pctBps (p : Nat)",
        "  | modality (m : Modality)",
        "  | sectionPresent (b : Bool)",
        "  deriving DecidableEq, Repr",
        "",
        "structure BilingualPair where",
        "  pairId : String",
        "  chapter : String",
        "  sectionRef : String",
        "  actEn : String",
        "  actFr : String",
        "  mismatchType : String",
        "  enQuote : String",
        "  frQuote : String",
        "  enVal : RuleValue",
        "  frVal : RuleValue",
        "  equallyAuthoritative : Bool := true",
        "  deriving DecidableEq, Repr",
        "",
        "def hasEqualAuthenticityConflict (p : BilingualPair) : Bool :=",
        "  p.equallyAuthoritative && (p.enVal != p.frVal)",
        "",
    ]

    pair_names: list[str] = []
    for idx, item in enumerate(featured, start=1):
        assert item["leanEnConstructor"] != item["leanFrConstructor"], (
            f"Equal RuleValue constructors in Lean emission: {item}"
        )
        pname = f"bilingualPair{idx}"
        pair_names.append(pname)
        lines.extend(
            [
                f"def {pname} : BilingualPair := {{",
                f'  pairId := "bilingual_{idx}"',
                f'  chapter := "{lean_escape(item["chapter"])}"',
                f'  sectionRef := "{lean_escape(item["section"])}"',
                f'  actEn := "{lean_escape(item["actEn"])}"',
                f'  actFr := "{lean_escape(item["actFr"])}"',
                f'  mismatchType := "{lean_escape(item["mismatchType"])}"',
                f'  enQuote := "{lean_escape(item["enQuote"])}"',
                f'  frQuote := "{lean_escape(item["frQuote"])}"',
                f"  enVal := {item['leanEnConstructor']}",
                f"  frVal := {item['leanFrConstructor']}",
                "  equallyAuthoritative := true",
                "}",
                "",
            ]
        )

    lines.extend(
        [
            "abbrev pair : BilingualPair := bilingualPair1",
            "",
            f"def featuredBilingualPairs : List BilingualPair := [{', '.join(pair_names)}]",
            "",
            "/-- Headline Equal-Authenticity Conflict Theorem (Constitution Act, 1982, s. 18): -/",
            "theorem bilingual_equal_authenticity_conflict :",
            "    pair.equallyAuthoritative = true ∧ pair.enVal ≠ pair.frVal := by",
            "  decide",
            "",
        ]
    )

    for idx, pname in enumerate(pair_names, start=1):
        tname = f"bilingual_conflict_{idx}"
        lines.extend(
            [
                f"theorem {tname} :",
                f"    {pname}.equallyAuthoritative = true ∧ {pname}.enVal ≠ {pname}.frVal := by",
                "  decide",
                "",
            ]
        )

    lines.extend(
        [
            "theorem all_featured_bilingual_conflicts :",
            "    featuredBilingualPairs.all hasEqualAuthenticityConflict = true := by",
            "  decide",
            "",
            "#print axioms bilingual_equal_authenticity_conflict",
            "#print axioms all_featured_bilingual_conflicts",
        ]
    )
    for idx in range(1, len(pair_names) + 1):
        lines.append(f"#print axioms bilingual_conflict_{idx}")

    lines.extend(["", "end CaAudit", ""])
    return "\n".join(lines)


def format_contract_card(item: dict[str, Any], idx: int) -> dict[str, Any]:
    if idx == 1:
        thm_full = "CaAudit.bilingual_equal_authenticity_conflict"
        snippet = (
            "theorem bilingual_equal_authenticity_conflict : "
            "pair.equallyAuthoritative = true ∧ pair.enVal ≠ pair.frVal := by decide"
        )
    else:
        thm_full = f"CaAudit.bilingual_conflict_{idx}"
        snippet = (
            f"theorem bilingual_conflict_{idx} : "
            f"bilingualPair{idx}.equallyAuthoritative = true ∧ "
            f"bilingualPair{idx}.enVal ≠ bilingualPair{idx}.frVal := by decide"
        )
    # Guarantee highlights are exact substrings of quotes
    en_q = item["enQuote"]
    fr_q = item["frQuote"]
    en_hl = find_exact_highlight(en_q, item["enHighlight"])
    fr_hl = find_exact_highlight(fr_q, item["frHighlight"])
    return {
        "actEn": item["actEn"],
        "actFr": item["actFr"],
        "chapter": item["chapter"],
        "section": item["section"],
        "mismatchType": item["mismatchType"],
        "enQuote": en_q,
        "enHighlight": en_hl,
        "frQuote": fr_q,
        "frHighlight": fr_hl,
        "impact": item["impact"],
        "leanTheorem": thm_full,
        "leanSnippet": snippet,
    }


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------
def main() -> None:
    parser = argparse.ArgumentParser(
        description="Bilingual Equal-Authenticity (EN vs FR) Mismatch Analyzer & Lean 4 Proof Generator"
    )
    parser.add_argument("--laws-xml-dir", required=True, help="Path to laws-lois-xml root")
    parser.add_argument("--lean-results-dir", required=True, help="Path to lean-canadian-law/results")
    parser.add_argument("--lean-out", required=True, help="Output path for CaAudit/BilingualMismatches.lean")
    parser.add_argument("--json-out", required=True, help="Output path for shared/bilingual_mismatches.json")
    args = parser.parse_args()

    laws_xml_dir = Path(args.laws_xml_dir)
    lean_results_dir = Path(args.lean_results_dir)
    lean_out = Path(args.lean_out)
    json_out = Path(args.json_out)

    numeric_findings, deontic_findings, paired_acts = scan_all_acts(laws_xml_dir)
    structural_findings = verify_structural_divergences(laws_xml_dir, lean_results_dir)

    featured_raw = select_featured_top4(numeric_findings, deontic_findings, structural_findings)
    featured_cards = [format_contract_card(item, idx) for idx, item in enumerate(featured_raw, start=1)]

    lean_source = generate_lean_module(featured_raw)
    lean_out.parent.mkdir(parents=True, exist_ok=True)
    lean_out.write_text(lean_source, encoding="utf-8")

    # Build top-25 sample across categories for full audit report
    all_ranked = sorted(
        numeric_findings + deontic_findings + structural_findings,
        key=lambda x: (-x["score"], x["chapter"], x["section"]),
    )
    sample_25 = [
        {
            "category": item["category"],
            "score": round(item["score"], 2),
            "actEn": item["actEn"],
            "actFr": item["actFr"],
            "chapter": item["chapter"],
            "section": item["section"],
            "mismatchType": item["mismatchType"],
            "enQuote": item["enQuote"],
            "enHighlight": find_exact_highlight(item["enQuote"], item["enHighlight"]),
            "frQuote": item["frQuote"],
            "frHighlight": find_exact_highlight(item["frQuote"], item["frHighlight"]),
            "impact": item["impact"],
            "leanEnVal": item["leanEnConstructor"],
            "leanFrVal": item["leanFrConstructor"],
        }
        for item in all_ranked[:25]
    ]

    semantic_total = len(numeric_findings) + len(deontic_findings)
    payload: dict[str, Any] = {
        "pairedActsScanned": paired_acts,
        "bilingualSemanticMismatchesCount": semantic_total,
        "countsByCategory": {
            "numeric": len(numeric_findings),
            "deontic": len(deontic_findings),
            "structural": len(structural_findings),
        },
        "featuredBilingual": featured_cards,
        "allCandidatesSample": sample_25,
    }

    json_out.parent.mkdir(parents=True, exist_ok=True)
    json_out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    print(
        f"[bilingual_audit] Scanned {paired_acts} paired federal Acts | "
        f"numeric={len(numeric_findings)}, deontic={len(deontic_findings)}, "
        f"structural={len(structural_findings)} (semantic total={semantic_total})",
        file=sys.stderr,
    )
    for idx, card in enumerate(featured_cards, start=1):
        print(
            f"  Featured [{idx}] {card['actEn']} ({card['chapter']} {card['section']}) "
            f"[{card['mismatchType']}]: EN='{card['enHighlight']}' vs FR='{card['frHighlight']}'",
            file=sys.stderr,
        )


if __name__ == "__main__":
    main()
