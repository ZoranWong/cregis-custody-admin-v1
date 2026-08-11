# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Start Vite dev server on port 8766, proxies /admin/* to backend
npm run build            # Typecheck + production build
npm run typecheck        # vue-tsc --noEmit (same as build but skips vite)
npm run test             # Vitest unit tests (src/**/*.test.ts, jsdom environment)
npm run test:e2e         # Playwright e2e tests (auto-starts backend + frontend)
npm run preview          # Preview production build on port 4173
```

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_ADMIN_BACKEND` | `http://api.vaulink.com/CRM` | Backend API target for proxy |
| `VITE_ADMIN_API_BASE` | `/admin` | API path prefix for fetch calls |
| `VITE_BASE` | `/` | Vite base URL (set to `custody-admin` for deploys) |
| `VITE_PORT` | `8766` | Dev server port |

### E2E environment variables

E2E tests auto-bootstrap a Spring Boot backend and Vite frontend. Override defaults:

| Variable | Default |
|---|---|
| `E2E_ADMIN_EMAIL` | `ops.e2e@cregis.com` |
| `E2E_ADMIN_USERNAME` | `ops-e2e` |
| `E2E_ADMIN_PASSWORD` | `Password123` |
| `E2E_ADMIN_ROLE` | `ADMIN` |
| `E2E_ADMIN_BACKEND_PORT` | `20033` |
| `E2E_ADMIN_FRONTEND_PORT` | `8776` |

Pass `PLAYWRIGHT_DISABLE_WEBSERVER=true` to connect against already-running services.

## Architecture

### Authentication flow (multi-gate)

The app implements a complex multi-gate authentication pipeline managed by the router (`src/router/index.ts`). The flow is:

1. **Login** → `LoginPage` (password or passkey)
2. **MFA gate** → either `MfaSetupPage` (first-time TOTP enrollment) or `MfaChallengePage` (TOTP verification)
3. **Strong auth gate** → `StrongAuthGatePage` (re-auth for high-risk actions, session regate, or expired sessions)
4. **First activation** → `FirstActivationPage` (employee invitation flow: set password → TOTP → recovery codes → passkey)
5. **Session continuity check** → on every navigation, the router guard calls `fetchSessionContinuity()` to validate session state and may redirect to re-auth or controlled handoff

Two Pinia stores manage auth state:
- **`useSessionStore`** — persisted `AuthenticatedSession` in `localStorage` (key: `cregis.admin.auth`). Holds token, user, MFA verification status.
- **`useAuthBootstrapStore`** — pending MFA state, strong-auth clearance tokens, and post-auth routing. Persisted to `localStorage`.

The `PendingAuthDestination` pattern (stored in `sessionStorage`) bridges auth completion to the intended post-login route.

### Routing and permission model

Routes declare their requirements via `meta`:
- `requiresAuth: true` — redirects to login if unauthenticated
- `requiresMfaVerified: true` — user must have completed MFA
- `requiredEntryId` — one of `"operations" | "risk" | "compliance" | "audit" | "system_administration"`. The post-auth route's `authorizedEntryIds` must include this value, otherwise the user lands on `ControlledHandoffPage`.
- `requiredTravelRuleRole` — additional role check for Travel Rule pages (`"specialist"` or `"supervisor"`)
- `guestOnly: true` — redirects authenticated users away from auth pages

The `PostAuthRoute` object (returned by the backend on login) carries `routeTarget`, `authorizedEntryIds`, and `currentEntryId` — the router uses these to determine which domain entry the user can access.

### API layer

- **`src/api/request.ts`** — core `apiRequest<T>()` function. Reads token from `localStorage`, sends JSON requests, unwraps `{ code, data, msg }` envelopes. On 401 or 403 with `semantic_code: "session_expired_or_missing"`, clears persisted auth.
- **`src/api/auth.ts`** — canonical passkey-first auth endpoints (`/v1/auth/...`) plus legacy password/MFA endpoints. Includes strict response normalizers that throw on contract mismatches.
- Other API files (`merchant.ts`, `kyb.ts`, `risk.ts`, `compliance.ts`, etc.) follow the same `apiRequest<T>()` pattern.

### Feature composables pattern

Business logic lives in `src/features/<domain>/` as composables (e.g., `useKybWorkbench.ts`, `useRiskQueue.ts`). These encapsulate API calls, state management, and business rules. Pages in `src/pages/<domain>/` are thin orchestration layers that compose feature composables and render UI.

Key domains: `kyb-workbench`, `merchant`, `risk`, `compliance`, `tickets`, `onboarding`, `ops`, `auth`, `mfa`, `strongauth`, `personal-center`, `system-admin`.

### Page layout structure

Two layout components:
- **`AuthLayout.vue`** — split-panel layout for login/MFA/setup pages with brand panel (left) and auth form (right)
- **`AdminShellLayout.vue`** — main app shell with `HeaderBar` (top), `SidebarNav` (left, 240px), and scrollable `<main>` content area

Both are used directly by page components (no layout nesting in the router).

### Stores beyond auth

- **`useNavigationStore`** — sidebar badge counts (onboarding, tasks) fetched from operations summary
- **`useUiStore`** — global toast state consumed by `GlobalToast.vue`

### Styling

CSS custom properties in `:root` (defined in `src/styles/main.css`). Design tokens for colors (`--ink-*`, `--accent-*`, `--warning-*`, `--danger-*`, `--success-*`), shadows, and layout dimensions. No CSS framework dependency beyond the custom property system.

### Backend relationship

This frontend is the admin UI for a Spring Boot backend (`custody-admin` module). The Vite dev server proxies `/admin/*` → backend. The E2E setup auto-starts the backend with bootstrap flags to create test operator accounts and seed KYB test cases.

### Test infrastructure

- **Vitest** — unit tests co-located with source files (`*.test.ts`). Setup file at `src/tests/setup.ts`. Uses `jsdom` environment.
- **Playwright** — e2e smoke tests in `e2e/`. Single worker (`fullyParallel: false`), 240s timeout. Uses Chrome channel by default. Auto-starts backend (with bootstrap operator + KYB seeds) and frontend dev server.