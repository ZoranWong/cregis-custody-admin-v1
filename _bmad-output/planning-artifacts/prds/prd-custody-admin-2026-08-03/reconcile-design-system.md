# Reconcile: Design System Report → PRD

Source: docs/design-system-report.md
PRD: prd-custody-admin-2026-08-03/prd.md

## Gaps Found

### 1. Custom Tailwind utilities (flex-c/flex-b/flex-cc, tad-200/tad-300) have no FR
The report (§1.3, §5 Phase 1 task 1.3) specifies creating custom `@utility` definitions (layout abbreviations `flex-c`/`flex-b`/`flex-cc` and transition-duration utilities `tad-200`/`tad-300`) as a borrowed Art Design Pro pattern. FR-3 only covers `@theme` color mapping; no FR requires the `@utility` block or these abbreviations to exist.

### 2. Font-family and font-mono token definitions missing from PRD
The report (§2.5) defines the `body` font-family stack (IBM Plex Sans + fallbacks) and a `--font-mono` token (SF Mono / Menlo / IBM Plex Mono). FR-2 enumerates color/size/radius/spacing/shadow/motion tokens but omits font-family and mono font tokens. FR-5 only touches the CLAUDE.md font name, not a Token definition.

### 3. File structure plan (styles/core/reset.css, dark.css) and component layout (common/ops/shell) not captured as a requirement
The report (§4) prescribes a concrete file structure: `styles/core/{tokens,tailwind,dark,reset}.css` plus a component layout split (`common/`, `ops/`, `shell/` with named files like AdminShellLayout.vue, HeaderBar.vue, SidebarNav.vue, AuthLayout.vue, AppPagination.vue, StatusPill.vue, MerchantSearchInput.vue, EChartStage.vue, LoadingOverlay.vue). FR-2/FR-3/FR-6 name only tokens.css, tailwind.css, main.css — reset.css and dark.css have no FR, and no FR captures the component directory structure.

### 4. Phase 1 task 1.4 (CLAUDE.md Tailwind-token removal) is broader than FR-5 wording
Phase 1 task 1.4 calls for "deleting non-existent Tailwind Token references" project-wide; FR-5 scopes the check to CLAUDE.md only. The migration mappings in §3 also imply removing global classes (Phase 2.4 "delete .btn global CSS", Phase 3.4 "main.css slimming") — FR-10/FR-15 cover this, but the report's specific "main.css only retains :root + reset" end-state (§3 intro, §5 Phase 3.4) is stricter than FR-15's "<300 lines / transitional global classes remain."

### 5. Tailwind utility mappings for tables, cards, tags, page-header, filter-bar, drawer dropped from PRD
The report §3 provides explicit Tailwind utility strings for `.data-table`, `.summary-card` (+ `::before` color variants), `.status-tag` (+ color variants), `.page-header`/`.page-title`/`.page-eyebrow`/`.page-subtitle`, `.filter-bar`, and `.drawer-*`. FR-7 includes the full `.btn` mapping table as an example, but FR-8/FR-9/FR-11/FR-12/FR-13/FR-14 only require "equivalent Tailwind utility combinations" without capturing the specific mappings. PRD defers all detail to "see design-system-report.md §3" for buttons only, silently dropping the other six mapping tables from the requirement spec.

### 6. Qualitative "Adapt — don't rewrite" migration concern partially under-specified
The report frames migration as preserving all existing CSS variable values and progressively replacing global classes (no behavior change). FR-6 and FR-15 mention transitional coexistence, but the PRD does not capture the explicit principle that token color values must remain byte-identical to current main.css (FR-2 says "consistent" but not "preserved unchanged"), nor the single-direction migration rule explicitly (only surfaced as counter-metric SM-C2).

## File Path
/Users/wang/workspace/cregis-custody-manager/docs/cregis-custody-new/frontend/admin/_bmad-output/planning-artifacts/prds/prd-custody-admin-2026-08-03/reconcile-design-system.md
