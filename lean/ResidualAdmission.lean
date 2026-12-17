-- ResidualAdmission.lean
-- Residual-honest encoding of the measured residual admission rule.
-- Software-only. Elaborates without Mathlib.
-- Claimed ≤ Interior. Mask must be zero.
-- Not a kernel-checked proof of an external theorem.

namespace ResidualAdmission

/-- Residual excess: max(0, claimed − interior). -/
def residual (claimed interior : Int) : Int :=
  max 0 (claimed - interior)

/-- Measured residual admission predicate.
    admit ⇔ (mask = 0) ∧ (claimed ≤ interior)
    Equivalent: residual = 0 ∧ mask = 0. -/
def admit (claimed interior : Int) (mask : Nat) : Bool :=
  (mask == 0) && (claimed ≤ interior)

/-- Mirror residual (diagnostic reflection only). Not used for admission. -/
def residualMirror (claimed interior : Int) : Int :=
  max 0 (interior - claimed)

/-- Boundary case: equal claimed and interior, mask zero → admit. -/
example : admit 15 15 0 = true := rfl

/-- Residual excess refuses. -/
example : admit 22 15 0 = false := rfl

/-- Nonzero mask refuses even when residual clears. -/
example : admit 10 15 1 = false := rfl

/-- Residual zero on boundary. -/
example : residual 15 15 = 0 := rfl

/-- Residual positive when claimed exceeds interior. -/
example : residual 22 15 = 7 := rfl

/-- Mirror residual zero when residual positive. -/
example : residualMirror 22 15 = 0 := rfl

/-- Mirror residual positive when residual zero. -/
example : residualMirror 10 15 = 5 := rfl

end ResidualAdmission
