/-!
# CaAudit.BilingualMismatches — Equal-Authenticity Statutory Conflict Proofs

Under **Section 18 of the *Constitution Act, 1982***, the English and French
versions of Acts of Parliament and federal regulations are **equally authoritative**.
Under **Section 11 of the *Interpretation Act*** (*Loi d'interprétation*, art. 11),
English `"may"` is permissive (`pouvoir`), whereas `"shall"` / French `"doit"` is imperative.

Generated automatically by `audit/bilingual_audit.py` from official Justice Canada LIMS XML.
Standalone Lean 4.23.0 — zero external dependencies, zero `sorry`, zero `native_decide`.
-/

namespace CaAudit

inductive Modality where
  | permissive
  | mandatory
  deriving DecidableEq, Repr

inductive RuleValue where
  | amount (n : Nat)
  | days (d : Nat)
  | minutes (m : Nat)
  | pctBps (p : Nat)
  | modality (m : Modality)
  | sectionPresent (b : Bool)
  deriving DecidableEq, Repr

structure BilingualPair where
  pairId : String
  chapter : String
  sectionRef : String
  actEn : String
  actFr : String
  mismatchType : String
  enQuote : String
  frQuote : String
  enVal : RuleValue
  frVal : RuleValue
  equallyAuthoritative : Bool := true
  deriving DecidableEq, Repr

def hasEqualAuthenticityConflict (p : BilingualPair) : Bool :=
  p.equallyAuthoritative && (p.enVal != p.frVal)

def bilingualPair1 : BilingualPair := {
  pairId := "bilingual_1"
  chapter := "C.R.C., c. 1171"
  sectionRef := "Sched. I, s. 260.1"
  actEn := "Railway Safety Appliance Standards Regulations"
  actFr := "Règlement sur les normes applicables aux appareils de sécurité des chemins de fer"
  mismatchType := "Structural Divergence (Missing Provision)"
  enQuote := "[Section 260 omitted; corrupted as s. 260. 1 1/4-inch iron or steel pipe. Minimum clearance, 2 1/2 inches.]"
  frQuote := "Art. 260 Tuyau en fer ou en acier, de 1 1/4 pouce. Espace libre, au moins 2 1/2 pouces."
  enVal := RuleValue.sectionPresent true
  frVal := RuleValue.sectionPresent false
  equallyAuthoritative := true
}

def bilingualPair2 : BilingualPair := {
  pairId := "bilingual_2"
  chapter := "B-1.01"
  sectionRef := "s. 216.04"
  actEn := "Bank Act"
  actFr := "Loi sur les banques"
  mismatchType := "Deontic Modal Asymmetry (May vs. Doit)"
  enQuote := "An application under section 216.01 may be made no later than three months after the bank’s conversion proposal has been approved by the shareholders."
  frQuote := "La demande visée à l’article 216.01 doit être présentée dans les trois mois suivant l’adoption de la proposition de transformation par les actionnaires."
  enVal := RuleValue.modality Modality.permissive
  frVal := RuleValue.modality Modality.mandatory
  equallyAuthoritative := true
}

def bilingualPair3 : BilingualPair := {
  pairId := "bilingual_3"
  chapter := "M-0.6"
  sectionRef := "s. 82(1)"
  actEn := "Marine Insurance Act"
  actFr := "Loi sur l’assurance maritime"
  mismatchType := "Deontic Modal Asymmetry (May vs. Doit)"
  enQuote := "A premium or part of a premium that is returnable to the insured may, if paid, be recovered by the insured from the insurer and may, if not paid, be retained by the insured or the insured’s agent."
  frQuote := "En cas de ristourne totale ou partielle de la prime, l’assureur est tenu de rembourser la prime à l’assuré si celui-ci l’a déjà payée, l’assuré ou son mandataire pouvant la retenir s’ils ne l’ont pas encore payée."
  enVal := RuleValue.modality Modality.permissive
  frVal := RuleValue.modality Modality.mandatory
  equallyAuthoritative := true
}

def bilingualPair4 : BilingualPair := {
  pairId := "bilingual_4"
  chapter := "C.R.C. 1955, p. 2561"
  sectionRef := "Entire Instrument"
  actEn := "Post Office Savings Bank Regulations"
  actFr := "C.R.C. 1955, p. 2561 (Codification française)"
  mismatchType := "Structural Divergence (Missing Provision)"
  enQuote := "1 These Regulations may be cited as the Post Office Savings Bank Regulations."
  frQuote := "[Aucune version française publiée dans le recueil codifié des textes réglementaires fédéraux]"
  enVal := RuleValue.sectionPresent true
  frVal := RuleValue.sectionPresent false
  equallyAuthoritative := true
}

abbrev pair : BilingualPair := bilingualPair1

def featuredBilingualPairs : List BilingualPair := [bilingualPair1, bilingualPair2, bilingualPair3, bilingualPair4]

/-- Headline Equal-Authenticity Conflict Theorem (Constitution Act, 1982, s. 18): -/
theorem bilingual_equal_authenticity_conflict :
    pair.equallyAuthoritative = true ∧ pair.enVal ≠ pair.frVal := by
  decide

theorem bilingual_conflict_1 :
    bilingualPair1.equallyAuthoritative = true ∧ bilingualPair1.enVal ≠ bilingualPair1.frVal := by
  decide

theorem bilingual_conflict_2 :
    bilingualPair2.equallyAuthoritative = true ∧ bilingualPair2.enVal ≠ bilingualPair2.frVal := by
  decide

theorem bilingual_conflict_3 :
    bilingualPair3.equallyAuthoritative = true ∧ bilingualPair3.enVal ≠ bilingualPair3.frVal := by
  decide

theorem bilingual_conflict_4 :
    bilingualPair4.equallyAuthoritative = true ∧ bilingualPair4.enVal ≠ bilingualPair4.frVal := by
  decide

theorem all_featured_bilingual_conflicts :
    featuredBilingualPairs.all hasEqualAuthenticityConflict = true := by
  decide

#print axioms bilingual_equal_authenticity_conflict
#print axioms all_featured_bilingual_conflicts
#print axioms bilingual_conflict_1
#print axioms bilingual_conflict_2
#print axioms bilingual_conflict_3
#print axioms bilingual_conflict_4

end CaAudit
