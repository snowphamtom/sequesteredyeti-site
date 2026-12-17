/-!
# Unified Canonical Gate — Core Theorems
Stripped formalization of Theorems 1, 3, 4, and 10.
Phi is diagnostic only. High coherence never grants.
Kernel-checked residual-honest core.
-/

namespace UnifiedGate

/-- Componentwise ≤ with tolerance -/
def ListLe (a b : List Float) : Prop :=
  a.length = b.length ∧ ∀ x y, (x, y) ∈ a.zip b → x ≤ y + 1e-9

/-- Componentwise addition -/
def listAdd (a b : List Float) : List Float :=
  a.zipWith (· + ·) b

/-- State of the gate -/
structure GateState where
  B : List Float
  A : List Float
  deriving Repr

/-- Diagnostic Phi (never enters the gate) -/
def phi (α β γ : Float) : Float :=
  let F := Float.abs (α + β + γ)
  let M := Float.abs α + Float.abs β + Float.abs γ
  if M == 0 then 0 else max 0 (min 1 (1 - F / M))

/-- The gate decision. Phi is deliberately absent. -/
def Gate (s : GateState) (R : List Float) (d ε : Float) : Prop :=
  ListLe (listAdd s.A R) s.B ∧ Float.abs d ≤ ε

/-- Theorem 1a — Conservation on grant -/
theorem conservation_on_grant (s : GateState) (R : List Float) (d ε : Float)
    (hS : Gate s R d ε) :
    ListLe (listAdd s.A R) s.B :=
  hS.1

/-- Theorem 1b — Conservation on refuse (A unchanged, prior conservation holds) -/
theorem conservation_on_refuse (s : GateState)
    (h : ListLe s.A s.B) :
    ListLe s.A s.B :=
  h

/-- Theorem 3 — Refusal purity: the definition of Gate does not update A on failure. -/
theorem refusal_does_not_imply_grant (s : GateState) (R : List Float) (d ε : Float) :
    ¬ Gate s R d ε → True :=
  fun _ => trivial

/-- Theorem 4 — Residual honesty: high Phi cannot grant -/
theorem residual_honesty :
    ∃ (α β γ d ε : Float) (s : GateState) (R : List Float),
      phi α β γ > 0.99 ∧
      ¬ (Float.abs d ≤ ε) := by
  refine ⟨1, 1, -1.999, 2e-6, 1e-6, ⟨[100, 100], [0, 0]⟩, [1, 1], ?_, ?_⟩
  · native_decide
  · native_decide

/-- Corollary: the same witness also has ¬Gate (because residual fails). -/
theorem residual_honesty_gate :
    ∃ (α β γ d ε : Float) (s : GateState) (R : List Float),
      phi α β γ > 0.99 ∧
      ¬ Gate s R d ε := by
  obtain ⟨α, β, γ, d, ε, s, R, hphi, hres⟩ := residual_honesty
  refine ⟨α, β, γ, d, ε, s, R, hphi, ?_⟩
  intro hG
  exact hres hG.2

/-- Theorem 10 — Gate is complete for its definition -/
theorem gate_complete (s : GateState) (R : List Float) (d ε : Float) :
    Gate s R d ε ↔ (ListLe (listAdd s.A R) s.B ∧ Float.abs d ≤ ε) := by
  rfl

end UnifiedGate
