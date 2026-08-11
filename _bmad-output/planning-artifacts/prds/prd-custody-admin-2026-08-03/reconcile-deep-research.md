# Reconcile: Deep Research Report → PRD

**Source:** `docs/deep-research-ui-optimization-report.md` (101 agents, 7 high-confidence conclusions)
**PRD:** `_bmad-output/planning-artifacts/prds/prd-custody-admin-2026-08-03/prd.md`
**Date:** 2026-08-03

The PRD is broadly faithful — it converts the report's conclusions into Phase 1-5 FRs and captures most technical findings (Tailwind v4, token layer, CLAUDE.md drift, 1033-line main.css, role dashboards, dark mode, audit trail). The gaps below are meaningful omissions, not wording differences.

## Gaps Found

### 1. Design Principles Framework dropped (source §3.2)
The source defines four Cregis-adapted design principles — **Consistency, Feedback, Efficiency, Controllability** — with specific operational meanings (e.g., Controllability = "高危操作有确认和可逆路径" for freeze/asset-transfer; Efficiency = batch risk disposal / batch compliance review). The PRD has no principles section. Controllability's "reversibility" requirement for high-risk operations is only implicit in UJ-1 (a confirmation dialog), not stated as a cross-cutting NFR. **Recommendation:** add a short "Design Principles" subsection (§3 or §8) and an FR/NFR requiring two-step confirmation + reversibility path for freeze/asset-transfer class operations.

### 2. Rejected-templates decision record missing (source §4.3, §4.4)
The report explicitly lists 5 templates rejected via adversarial voting (vue-pure-admin, Vue Vben Admin v5, Geeker-Admin, vue-admin-better, Soybean Admin) and the directive "不要直接采用任何通用模板." The PRD cites Art Design Pro as the reference but never records *why* alternatives were rejected or the "do not adopt a generic template wholesale" boundary. **Recommendation:** add a Non-Goal or ADR-style note so downstream agents don't reintroduce a generic admin template.

### 3. Font-size consolidation table is partial (source §6.1, FR-4)
Source P1 recommends consolidating `20/22px→18px`. PRD FR-4 lists `20px→18px` and `24px→22px` but omits the `22px→18px` consolidation (22px instead becomes a new `--text-stat` token). This is a silent contradiction: the source wanted fewer non-standard sizes; the PRD keeps 22px as a first-class token. Either reconcile the rationale or mark as an explicit decision in §9 Open Questions.

### 4. Art Design Pro architecture details not captured (source Appendix B)
Appendix B provides load-bearing implementation detail the PRD should preserve: the `styles/core/` file layering (`tailwind.css` / `el-light.scss` / `el-dark.scss` / `dark.scss` / `reset.scss` / `mixin.scss` / `app.scss`), the custom utility set (`flex-c`/`flex-b`/`flex-cc`/`flex-cb`/`tad-200`/`tad-300`/`rounded-custom-xs`/`c-p`), the OKLCH token value table, and the 9-level grayscale light/dark table. The PRD's FR-3 only says "map via `@theme`" without the target file structure or the utility-naming convention. **Recommendation:** reference these in FR-2/FR-3 or the design-system report cross-link so the layering convention is binding.

### 5. Secondary reference (RuoYi-Vue3) for Element Plus dark mode dropped (source §4.2)
Source cites RuoYi-Vue3 as a verified reference specifically for Element Plus dark-mode best practice. FR-21's dark-mode assumption references only Art Design Pro. Element Plus dark-theme handling (`el-dark.scss` overrides) is the riskier part of FR-21; dropping the RuoYi reference removes a concrete implementation guide. **Recommendation:** add RuoYi-Vue3 to FR-21/§10 assumptions as a secondary reference for Element Plus dark theming.

### 6. Qualitative interaction philosophy + brand tone silently dropped (source §1.1, §3.3)
Two qualitative directives have no FR home:
- **Interaction:** "减少动画炫技，强化操作确认、状态流转可视化" (reduce flashy animation, reinforce confirmation and state-transition visualization).
- **Brand tone:** "专业、安全、机构级" visual register driven by the trust-first/safe narrative (#00BE78 conveys safety/trust).

The PRD captures visual *equivalence* (screenshots match) but not the "minimize gratuitous animation" interaction principle or the brand-tone constraint. **Recommendation:** add an NFR under §8 stating animation should be functional/state-driven only (no decorative motion), and that the institutional/trust register must be preserved.

### 7. Dashboard taxonomy + Headless UI trend not captured (source §5.1)
Two verified trends with no FR trace:
- **Dashboard taxonomy:** three dashboard types — strategic / analytical / operational — per role. PRD FR-16~FR-20 builds role dashboards without stating which type each role should receive (e.g., Operations=operational, Risk=analytical, executives=strategic).
- **Headless UI architecture:** "交互逻辑与视觉呈现解耦" — interaction logic decoupled from visual presentation. No architecture directive in the PRD.

## Summary
7 gaps. None are showstoppers, but gaps 1, 6, and 7 are qualitative/philosophical directives the FR structure naturally drops; gaps 2, 4, 5 are decision-record and implementation-detail losses that will resurface during execution if not pinned now.
