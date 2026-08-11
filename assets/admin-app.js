(function () {
  "use strict";

  const metaBase = document.querySelector('meta[name="admin-base"]')?.getAttribute("content");
  const ADMIN_BASE = metaBase || (window.location.pathname.startsWith("/admin") ? "/admin" : "");
  const AUTH_STORAGE_KEY = "cregis.admin.auth";
  const MFA_STORAGE_KEY = "cregis.admin.mfa";
  const UI_STORAGE_KEY = "cregis.admin.ui";
  const UI_TEXT_MAP = Object.freeze({
    "新提交": "New",
    "已激活": "Active",
    "待补件": "Supplements",
    "队列流入": "Queue inflow",
    "审核触达": "Review touched",
    "已决策": "Decisioned",
    "待审核": "Pending review",
    "审核中": "Under review",
    "人工复核": "Manual review",
    "待决策": "Decision due",
    "已通过": "Approved",
    "已拒绝": "Rejected",
    "已关闭": "Closed",
    "已分派": "Assigned",
    "未分派": "Unassigned",
    "已查看": "Viewed",
    "未查看": "Unviewed",
    "高优先级": "High",
    "中优先级": "Medium",
    "低优先级": "Low",
    "近 SLA": "Near SLA",
    "超时": "Overdue",
    "正常": "On track",
    "运营": "Operations",
    "合规": "Compliance",
    "风控": "Risk",
    "审计": "Audit",
    "系统管理员": "System Admin"
  });
  const UI_TEXT_REPLACEMENTS = Object.freeze([
    ["待补件", "Supplements"],
    ["待审核", "Pending review"],
    ["审核中", "Under review"],
    ["人工复核", "Manual review"],
    ["待决策", "Decision due"],
    ["已分派", "Assigned"],
    ["未分派", "Unassigned"],
    ["已查看", "Viewed"],
    ["未查看", "Unviewed"],
    ["近 SLA", "Near SLA"],
    ["超时", "Overdue"],
    ["正常", "On track"]
  ]);
  const DEFAULT_CASE_FILTERS = Object.freeze({
    pageNum: 1,
    pageSize: 10,
    view: "REVIEW",
    currentStage: "",
    providerCode: "",
    priorityLevel: "",
    slaState: "",
    assignedRole: "",
    ownerKeyword: "",
    caseNo: "",
    merchantName: "",
    processingStatus: "",
    decisionStatus: ""
  });
  const DEFAULT_TASK_FILTERS = Object.freeze({
    pageNum: 1,
    pageSize: 10,
    taskStatus: "",
    currentStage: "",
    priorityLevel: "",
    slaState: "",
    assignedRole: "",
    ownerKeyword: "",
    caseNo: "",
    merchantName: ""
  });

  const state = {
    auth: loadAuthState(),
    mfa: loadMfaState(),
    route: parseRoute(window.location.hash),
    ui: {
      busy: false,
      error: "",
      toast: null,
      modal: null,
      userMenuOpen: false
    },
    security: {
      passkeyConfigured: null,
      passkeySupported: typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials,
      recoveryCode: "",
      lastRecoveryRefreshAt: "",
      loading: false
    },
    home: {
      summary: null,
      taskQueue: null,
      customerStatusChart: null,
      servicePulseChart: null
    },
    workbench: loadWorkbenchUiState(),
    caseDetail: null,
    staffOptions: []
  };
  let customerStatusChartInstance = null;
  let servicePulseChartInstance = null;
  let pendingMfaSetupRequest = null;

  const root = document.getElementById("app");
  const datetimeFormatter = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  window.addEventListener("hashchange", onHashChange);
  window.addEventListener("resize", onWindowResize);

  init().catch((error) => {
    console.error(error);
    showToast("error", "Initialization failed", getErrorMessage(error));
    render();
  });

  async function init() {
    ensureRoute();
    render();
    await loadCurrentRouteData(true);
    render();
  }

  async function onHashChange() {
    state.route = parseRoute(window.location.hash);
    state.ui.userMenuOpen = false;
    ensureRoute();
    render();
    await loadCurrentRouteData(false);
    render();
  }

  function onWindowResize() {
    if (customerStatusChartInstance) {
      customerStatusChartInstance.resize();
    }
    if (servicePulseChartInstance) {
      servicePulseChartInstance.resize();
    }
  }

  function ensureRoute() {
    if (state.auth) {
      if (!state.route.name || state.route.name === "login" || state.route.name === "mfa-setup" || state.route.name === "mfa-challenge") {
        replaceHash("#/home");
        state.route = parseRoute(window.location.hash);
      }
      return;
    }
    if (state.mfa) {
      const allowed = state.route.name === "mfa-setup" || state.route.name === "mfa-challenge";
      if (!allowed) {
        replaceHash(resolvePendingMfaHash());
        state.route = parseRoute(window.location.hash);
      }
      return;
    }
    if (state.route.name !== "login") {
      replaceHash("#/login");
      state.route = parseRoute(window.location.hash);
      return;
    }
    if (!state.route.name) {
      replaceHash("#/login");
      state.route = parseRoute(window.location.hash);
    }
  }

  function render() {
    root.innerHTML = state.auth
      ? renderAppShell()
      : state.mfa
        ? renderMfaFlow()
        : renderLoginScreen();
    renderToast();
    renderModal();
    syncDocumentTitle();
    syncHomeCharts();
  }

  async function loadCurrentRouteData(force) {
    if (state.mfa) {
      if (state.route.name === "mfa-setup") {
        await loadMfaSetup(force);
      }
      return;
    }
    if (!state.auth) {
      return;
    }
    state.ui.busy = true;
    state.ui.error = "";
    render();
    try {
      if (state.route.name === "home") {
        await loadHomeData(force);
      } else if (state.route.name === "kyb-workbench") {
        await loadWorkbenchData(force);
      } else if (state.route.name === "kyb-case-detail") {
        await loadCaseDetail(state.route.caseId, force);
      } else if (state.route.name === "security") {
        await loadSecurityData(force);
      }
    } catch (error) {
      state.ui.error = getErrorMessage(error);
      showToast("error", "Unable to load data", state.ui.error);
    } finally {
      state.ui.busy = false;
    }
  }

  async function loadHomeData(force) {
    if (!force && state.home.summary && state.home.taskQueue) {
      return;
    }
    const [summary, taskQueue, customerStatusChart, servicePulseChart] = await Promise.all([
      apiGet("/api/v1/operations/summary"),
      apiGet("/api/v1/operations/task-queue?pageNum=1&pageSize=8"),
      apiGet("/api/v1/operations/charts/customer-status"),
      apiGet("/api/v1/operations/charts/service-pulse")
    ]);
    state.home.summary = summary;
    state.home.taskQueue = taskQueue;
    state.home.customerStatusChart = customerStatusChart;
    state.home.servicePulseChart = servicePulseChart;
  }

  async function loadWorkbenchData(force) {
    const needsOverview = force || !state.workbench.filterOptionsLoaded;
    if (needsOverview) {
      const [overview, staffOptions] = await Promise.all([
        apiGet("/api/v1/admin/kyb/workbench/overview"),
        loadStaffOptions(true)
      ]);
      state.workbench.caseSummary = overview?.bootstrap?.caseQueueSummary || null;
      state.workbench.taskSummary = overview?.bootstrap?.taskQueueSummary || null;
      state.workbench.caseFilterOptions = overview?.bootstrap?.caseFilterOptions || null;
      state.workbench.taskFilterOptions = overview?.bootstrap?.taskFilterOptions || null;
      state.workbench.casePage = overview?.casePage || null;
      state.workbench.taskPage = overview?.taskPage || null;
      state.workbench.filterOptionsLoaded = true;
      state.staffOptions = staffOptions;
    } else {
      await loadStaffOptions(false);
    }

    if (state.workbench.activeTab === "cases" && state.workbench.dirtyCasePage) {
      state.workbench.casePage = await apiGet("/api/v1/admin/kyb/cases" + toQueryString(state.workbench.caseFilters));
      state.workbench.dirtyCasePage = false;
    }
    if (state.workbench.activeTab === "tasks" && state.workbench.dirtyTaskPage) {
      const [taskPage, taskSummary] = await Promise.all([
        apiGet("/api/v1/admin/kyb/tasks" + toQueryString(state.workbench.taskFilters)),
        apiGet("/api/v1/admin/kyb/tasks/summary" + toQueryString(state.workbench.taskFilters))
      ]);
      state.workbench.taskPage = taskPage;
      state.workbench.taskSummary = taskSummary;
      state.workbench.dirtyTaskPage = false;
    }
  }

  async function loadCaseDetail(caseId, force) {
    if (!caseId) {
      throw new Error("Missing case id");
    }
    if (!force && state.caseDetail && String(state.caseDetail.id) === String(caseId)) {
      return;
    }
    const [detail] = await Promise.all([
      apiGet(`/api/v1/admin/kyb/cases/${caseId}`),
      loadStaffOptions(false)
    ]);
    state.caseDetail = detail;
  }

  async function loadStaffOptions(force) {
    if (!force && state.staffOptions.length > 0) {
      return state.staffOptions;
    }
    const users = await apiGet("/system/staff/list");
    state.staffOptions = Array.isArray(users) ? users : [];
    return state.staffOptions;
  }

  async function loadMfaSetup(force) {
    if (!state.mfa?.token) {
      clearAuthState();
      return;
    }
    if (!force && state.mfa?.setup?.qrCodeBase64) {
      return;
    }
    if (pendingMfaSetupRequest) {
      await pendingMfaSetupRequest;
      return;
    }
    try {
      pendingMfaSetupRequest = apiPost("/v1/auth/mfa/settings/totp/setup", {
        mfaToken: state.mfa.token,
        email: state.mfa.email || ""
      }, false);
      const setup = await pendingMfaSetupRequest;
      state.mfa = {
        ...state.mfa,
        setup
      };
      persistMfaState(state.mfa);
    } catch (error) {
      if (handlePendingMfaError(error)) {
        return;
      }
      throw error;
    } finally {
      pendingMfaSetupRequest = null;
    }
  }

  async function loadSecurityData(force) {
    if (!state.auth) {
      return;
    }
    if (!force && state.security.passkeyConfigured != null) {
      return;
    }
    state.security.loading = true;
    try {
      const passkeyConfigured = await apiGet("/v1/auth/mfa/settings/passkey/has");
      state.security.passkeyConfigured = !!passkeyConfigured;
    } finally {
      state.security.loading = false;
    }
  }

  function resolvePendingMfaHash() {
    if (!state.mfa) {
      return "#/login";
    }
    if (!state.mfa.totp && !state.mfa.passkey) {
      return "#/auth/mfa/setup";
    }
    return "#/auth/mfa/challenge";
  }

  function renderLoginScreen() {
    const loginState = state.ui.busy
      ? "loading"
      : isAccessDeniedError(state.ui.error)
        ? "denied"
        : state.ui.error
          ? "error"
          : "default";
    const errorMessage = state.ui.error || "The credentials could not be verified. Check your email and password, then try again.";
    return `
      <main class="page login-page${state.ui.busy ? " is-busy" : ""}" data-state="${loginState}">
        <section class="shell">
          <aside class="brand-panel">
            <div class="brand-inner">
              <div class="brand-mark">
                ${brandMarkIcon()}
                Cregis Custody
              </div>

              <div class="eyebrow">Cregis Custody System</div>
              <h1 class="brand-title">Operational control and oversight for the custody system.</h1>
              <p class="brand-copy">Use this internal portal to manage custody operations, risk handling, compliance governance, audit traceability, and system administration in one controlled workspace.</p>

              <div class="principle-stack">
                ${renderPrincipleCard(
                  "Operational coordination",
                  "Track onboarding, delivery progress, service quality, and cross-team execution from one internal platform.",
                  operationalCoordinationIcon()
                )}
                ${renderPrincipleCard(
                  "Risk and compliance control",
                  "Handle alerts, reviews, violations, and rectification tasks through a governed management workspace.",
                  riskComplianceControlIcon()
                )}
                ${renderPrincipleCard(
                  "Audit and system assurance",
                  "Review traceability records, access control, monitoring signals, and approval evidence in one place.",
                  auditAssuranceIcon()
                )}
              </div>
            </div>

            <div class="brand-footer">
              <div class="footer-chip">Cregis custody system</div>
              <div class="footer-chip">Internal access only</div>
              <div class="footer-chip">Authorized users only</div>
            </div>
          </aside>

          <section class="auth-panel">
            <div class="auth-shell">
              <div class="auth-topbar">
                <div class="status-pill">Internal access only</div>
                <small>Custody system backend platform</small>
              </div>

              <div class="auth-card">
                <h1>Sign in to Custody Admin Portal</h1>
                <p>Use your internal identity to access the backend management workspace for the Cregis custody system. Keep the experience direct, professional, and operationally ready.</p>

                <div class="action-stack">
                  <button id="passkeyButton" class="button button-primary" type="button" data-action="passkey-signin"${state.ui.busy ? " disabled" : ""}>
                    ${passkeyIcon()}
                    <span id="passkeyButtonText">${state.ui.busy ? "Signing in..." : "Sign in with Passkey"}</span>
                  </button>

                  <div class="divider">Fallback access</div>

                  <form id="loginForm" data-form="login">
                    <div class="field-grid">
                      <div class="field">
                        <label for="email">Work email</label>
                        <input id="email" name="email" type="email" placeholder="name@cregis.com" autocomplete="username" required>
                      </div>
                      <div class="field">
                        <label for="password">Password</label>
                        <input id="password" name="password" type="password" placeholder="Enter password" autocomplete="current-password" required>
                      </div>
                    </div>

                    <div class="meta-row">
                      <label>
                        <input type="checkbox" name="rememberDevice" checked>
                        <span>Remember this device</span>
                      </label>
                      <a id="needAccessLink" href="#" data-action="open-access-request">Need access?</a>
                    </div>

                    <button id="submitButton" class="button button-secondary auth-submit" type="submit"${state.ui.busy ? " disabled" : ""}>
                      <span id="submitButtonText">${state.ui.busy ? "Signing in..." : "Sign in with email and password"}</span>
                    </button>
                  </form>
                </div>

                <div class="feedback feedback-loading">
                  <strong>Signing in</strong>
                  Verifying your identity and routing you to the default authorized home page.
                </div>

                <div class="feedback feedback-error">
                  <strong>Sign-in failed</strong>
                  ${escapeHtml(errorMessage)}
                </div>

                <div class="feedback feedback-denied">
                  <strong>No authorized role</strong>
                  This account does not currently have access to the custody admin portal. Contact the system administrator to request a role.
                </div>

                <div class="footer-note">
                  <span>Secure internal entry for authorized personnel.</span>
                  <span>No external registration path on this page.</span>
                </div>
              </div>
            </div>
          </section>
        </section>
      </main>
    `;
  }

  function renderMfaFlow() {
    const content = state.route.name === "mfa-setup" ? renderMfaSetupPanel() : renderMfaChallengePanel();
    return `
      <main class="page login-page mfa-page${state.ui.busy ? " is-busy" : ""}">
        <section class="shell">
          <aside class="brand-panel">
            <div class="brand-inner">
              <div class="brand-mark">
                ${brandMarkIcon()}
                Cregis Custody
              </div>

              <div class="eyebrow">Admin security</div>
              <h1 class="brand-title">Protected operator access with mandatory multi-factor verification.</h1>
              <p class="brand-copy">Every admin session must complete two-factor verification before it can enter the custody operations workspace. TOTP is required for all operators. Passkey remains optional after the first secure sign-in.</p>

              <div class="principle-stack">
                ${renderPrincipleCard(
                  "Mandatory TOTP setup",
                  "First-time access is blocked until the account binds an authenticator app and saves recovery codes.",
                  riskComplianceControlIcon()
                )}
                ${renderPrincipleCard(
                  "Challenge before entry",
                  "After setup, a second verification step is still required before the platform issues the real admin session.",
                  auditAssuranceIcon()
                )}
                ${renderPrincipleCard(
                  "Security center management",
                  "Recovery code refresh and optional passkey registration remain available after sign-in from the personal menu.",
                  operationalCoordinationIcon()
                )}
              </div>
            </div>

            <div class="brand-footer">
              <div class="footer-chip">Mandatory MFA</div>
              <div class="footer-chip">Admin-only access</div>
              <div class="footer-chip">Recovery codes required</div>
            </div>
          </aside>

          <section class="auth-panel">
            <div class="auth-shell">
              <div class="auth-topbar">
                <div class="status-pill">Security checkpoint</div>
                <small>Cregis Custody Admin Portal</small>
              </div>
              ${content}
            </div>
          </section>
        </section>
      </main>
    `;
  }

  function renderMfaSetupPanel() {
    const setup = state.mfa?.setup;
    const recoveryCode = state.mfa?.recoveryCode || "";
    const setupReady = !!setup?.qrCodeBase64;
    const setupComplete = !!recoveryCode;
    const continueDisabled = !state.mfa?.recoveryAcknowledged;
    return `
      <div class="auth-card mfa-card">
        <div class="mfa-stepper">
          <span class="active">1. Set up TOTP</span>
          <span class="${setupComplete ? "active" : ""}">2. Save recovery codes</span>
          <span>3. Verify and enter</span>
        </div>
        <h1>Set up two-factor authentication</h1>
        <p>Scan the QR code with your authenticator app, enter a 6-digit code to activate TOTP, then save the recovery codes before you continue.</p>

        ${!setupReady ? `
          <div class="feedback feedback-loading is-visible">
            <strong>Preparing your security setup</strong>
            Generating the authenticator secret and QR code for this account.
          </div>
        ` : `
          <div class="mfa-setup-layout">
            <div class="mfa-qr-card">
              <div class="mfa-card-label">Authenticator QR</div>
              <img src="${escapeAttribute(setup.qrCodeBase64)}" alt="Authenticator QR code">
              <div class="mfa-secret-row">
                <span>Secret key</span>
                <button class="btn btn-secondary btn-sm" type="button" data-action="copy-text" data-copy="${escapeAttribute(setup.secretKey || "")}">Copy</button>
              </div>
              <code>${escapeHtml(setup.secretKey || "-")}</code>
              <p>Account label: ${escapeHtml(setup.accountName || state.mfa?.email || "-")}</p>
            </div>

            <div class="mfa-side-stack">
              <form class="mfa-inline-form" data-form="mfa-setup">
                <label for="mfaSetupCode">Verification code</label>
                <input id="mfaSetupCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required>
                <button class="button button-secondary auth-submit" type="submit"${setupComplete || state.ui.busy ? " disabled" : ""}>Activate TOTP</button>
              </form>

              <div class="mfa-note-card">
                <strong>What you need</strong>
                <span>Use Google Authenticator, 1Password, Microsoft Authenticator, or any TOTP-compatible app. After activation, you will still complete one more verification step before entering the platform.</span>
              </div>
            </div>
          </div>
        `}

        ${setupComplete ? `
          <div class="mfa-recovery-card">
            <div class="mfa-recovery-head">
              <div>
                <strong>Recovery codes</strong>
                <span>Store these codes offline. Each code can be used once if you lose access to your authenticator app.</span>
              </div>
              <button class="btn btn-secondary btn-sm" type="button" data-action="copy-text" data-copy="${escapeAttribute(recoveryCode)}">Copy</button>
            </div>
            <pre>${escapeHtml(formatRecoveryCodes(recoveryCode))}</pre>
            <label class="mfa-checkbox">
              <input type="checkbox" data-action="acknowledge-recovery-codes"${state.mfa?.recoveryAcknowledged ? " checked" : ""}>
              <span>I have stored these recovery codes in a secure location.</span>
            </label>
            <div class="mfa-continue-row">
              <button class="button button-primary" type="button" data-action="continue-to-mfa-challenge"${continueDisabled ? " disabled" : ""}>Continue to verification</button>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderMfaChallengePanel() {
    const hasPasskey = !!state.mfa?.passkey;
    return `
      <div class="auth-card mfa-card">
        <div class="mfa-stepper">
          <span class="${state.mfa?.totp ? "active" : ""}">1. TOTP configured</span>
          <span class="active">2. Verify your identity</span>
          <span>3. Enter admin workspace</span>
        </div>
        <h1>Verify your admin sign-in</h1>
        <p>Enter a fresh 6-digit code from your authenticator app to finish sign-in. ${hasPasskey ? "A registered passkey can also be used for this challenge." : "Passkey remains optional and can be added later from Security."}</p>

        <form class="mfa-inline-form" data-form="mfa-challenge">
          <label for="mfaChallengeCode">Authentication code</label>
          <input id="mfaChallengeCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required>
          <button class="button button-secondary auth-submit" type="submit"${state.ui.busy ? " disabled" : ""}>Verify and enter</button>
        </form>

        ${hasPasskey ? `
          <div class="divider">Alternative challenge</div>
          <button class="button button-primary" type="button" data-action="verify-passkey"${state.ui.busy ? " disabled" : ""}>
            ${passkeyIcon()}
            <span>Use registered passkey</span>
          </button>
        ` : `
          <div class="mfa-note-card">
            <strong>Optional next step</strong>
            <span>After you enter the portal, open Security from the user menu if you want to add a passkey as an additional second-factor option.</span>
          </div>
        `}
      </div>
    `;
  }

  function renderAppShell() {
    const onboardingBadge = state.home.summary?.onboardingPendingReviewCount || 0;
    const serviceBadge = state.home.summary?.openTicketCount || 0;
    const taskBadge = state.home.summary?.collaborationPendingCount || 0;
    const userName = state.auth?.user?.username || state.auth?.user?.email || "Operator";
    const userEmail = state.auth?.user?.email || "";
    const userRole = resolvePrimaryRoleLabel(state.auth?.user?.roles);
    return `
      <div class="screen-shell${state.ui.busy ? " is-busy" : ""}">
        <div class="app-shell">
          <aside class="sidebar">
            <div class="sidebar-brand">
              ${sidebarBrandIcon()}
              Cregis Custody
            </div>
            <div class="sidebar-scroll">
              <nav class="sidebar-nav">
                ${renderSidebarLink("home", "Home", "overview")}
              </nav>
              <div class="sidebar-section">Operations</div>
              <nav class="sidebar-nav" style="padding-top:0;">
                ${renderStaticNavItem("Merchants")}
                ${renderSidebarLink("kyb-workbench", "Onboarding", "", onboardingBadge > 0 ? String(onboardingBadge) : "")}
                ${renderStaticNavItem("Analytics")}
                ${renderStaticNavItem("Service", serviceBadge > 0 ? String(serviceBadge) : "")}
                ${renderStaticNavItem("Tasks", taskBadge > 0 ? String(taskBadge) : "")}
              </nav>
            </div>
            ${renderSidebarUserMenu(userName, userRole, userEmail)}
          </aside>
          <main class="main">
            ${renderHeader()}
            <div class="content">
              ${renderCurrentPage()}
            </div>
          </main>
        </div>
      </div>
    `;
  }

  function renderHeader() {
    const titleMap = {
      home: {
        title: "Home",
        subtitle: "Operations"
      },
      "kyb-workbench": {
        title: "Onboarding",
        subtitle: "Operations"
      },
      "kyb-case-detail": {
        title: "Onboarding",
        subtitle: "Operations"
      },
      security: {
        title: "Security",
        subtitle: "Account"
      }
    };
    const meta = titleMap[state.route.name] || titleMap.home;
    return `
      <header class="header">
        <div class="page-title">
          ${pageTitleIcon()}
          <div class="page-title-text">
            <div class="header-title">${escapeHtml(meta.title)}</div>
            <div class="header-sub">${escapeHtml(meta.subtitle)}</div>
          </div>
        </div>
        <div class="header-actions">
          ${state.route.name === "kyb-case-detail" ? `<button class="btn btn-secondary" data-action="go-workbench">Back to list</button>` : ""}
          <button class="btn btn-secondary" data-action="refresh-page"${state.ui.busy ? " disabled" : ""}>Refresh</button>
        </div>
      </header>
    `;
  }

  function renderCurrentPage() {
    if (state.ui.busy && state.route.name !== "kyb-case-detail" && state.route.name !== "kyb-workbench" && state.route.name !== "home" && state.route.name !== "security") {
      return renderLoadingState();
    }
    if (state.route.name === "home") {
      return renderHomePage();
    }
    if (state.route.name === "kyb-workbench") {
      return renderWorkbenchPage();
    }
    if (state.route.name === "kyb-case-detail") {
      return renderCaseDetailPage();
    }
    if (state.route.name === "security") {
      return renderSecurityPage();
    }
    return renderLoadingState();
  }

  function renderSecurityPage() {
    const passkeyConfigured = state.security.passkeyConfigured;
    const recoveryCode = state.security.recoveryCode;
    return `
      <div class="workspace-stack security-page">
        <section class="panel security-hero">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Account security</strong>
              <span>All admin accounts require TOTP. Manage recovery codes here and optionally add a passkey for the challenge step.</span>
            </div>
            <span class="panel-meta">Protected profile</span>
          </div>
          <div class="security-grid">
            <article class="security-card">
              <div class="security-card-head">
                <div>
                  <strong>Authenticator app</strong>
                  <span>TOTP is mandatory for every admin account.</span>
                </div>
                ${renderStatusPill("Configured", "success")}
              </div>
              <ul class="security-list">
                <li>Sign-in requires a fresh 6-digit code after your password.</li>
                <li>Recovery codes are only shown when you generate a new set.</li>
                <li>TOTP removal is not exposed here because MFA is mandatory for all operators.</li>
              </ul>
              <div class="security-actions">
                <button class="btn btn-primary" type="button" data-action="refresh-recovery-codes"${state.ui.busy ? " disabled" : ""}>Generate new recovery codes</button>
              </div>
            </article>

            <article class="security-card">
              <div class="security-card-head">
                <div>
                  <strong>Passkey</strong>
                  <span>Optional second-factor path for the MFA challenge.</span>
                </div>
                ${renderStatusPill(
                  passkeyConfigured == null
                    ? (state.security.loading ? "Loading" : "Unavailable")
                    : passkeyConfigured
                      ? "Configured"
                      : "Not configured",
                  passkeyConfigured ? "success" : "warn"
                )}
              </div>
              <ul class="security-list">
                <li>Passkey is optional and does not replace the initial TOTP requirement.</li>
                <li>Browser support is ${state.security.passkeySupported ? "available on this device" : "not available on this device"}.</li>
                <li>Once registered, the passkey can be used on the MFA challenge screen after password sign-in.</li>
              </ul>
              <div class="security-actions">
                <button class="btn btn-secondary" type="button" data-action="register-passkey"${state.ui.busy || !state.security.passkeySupported ? " disabled" : ""}>${passkeyConfigured ? "Register another passkey" : "Register passkey"}</button>
              </div>
            </article>
          </div>
        </section>

        ${recoveryCode ? `
          <section class="panel security-recovery-panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Latest recovery codes</strong>
                <span>Store these offline now. This view will disappear after you leave the page.</span>
              </div>
              <span class="panel-meta">${formatDateTime(state.security.lastRecoveryRefreshAt)}</span>
            </div>
            <div class="security-recovery-card">
              <pre>${escapeHtml(formatRecoveryCodes(recoveryCode))}</pre>
              <div class="security-actions">
                <button class="btn btn-secondary" type="button" data-action="copy-text" data-copy="${escapeAttribute(recoveryCode)}">Copy codes</button>
              </div>
            </div>
          </section>
        ` : ""}
      </div>
    `;
  }

  function renderHomePage() {
    const summary = state.home.summary;
    if (!summary) {
      return renderLoadingState("Loading operations home", "Fetching summary cards, queue, and service pulse.");
    }

    const taskPage = state.home.taskQueue || { records: [] };
    const customerChart = state.home.customerStatusChart;
    const pulseChart = state.home.servicePulseChart;

    return `
      <div class="workspace-stack operations-home">
        <section class="summary-strip">
          ${renderPrototypeSummaryCard("warn", "Onboarding", summary.onboardingPendingReviewCount, `${summary.onboardingNearSlaCount || 0} near SLA`, [
            ["Supplements", summary.onboardingSupplementsCount || 0],
            ["Pending decision", summary.onboardingDecisionDueCount || 0]
          ])}
          ${renderPrototypeSummaryCard("info", "Tickets", summary.openTicketCount, `${summary.overdueTicketCount || 0} over SLA`, [
            ["Complaints", summary.complaintCount || 0],
            ["Blocked cases", 0]
          ])}
          ${renderPrototypeSummaryCard("neutral", "Renewals", summary.renewalPendingCount, `${summary.renewalExpiringSoonCount || 0} due in 7d`, [
            ["At risk", summary.renewalChurnRiskCount || 0],
            ["Waiting reply", summary.renewalPendingCount || 0]
          ])}
          ${renderPrototypeSummaryCard("ok", "Tasks", summary.collaborationPendingCount, `${summary.collaborationOverdueCount || 0} overdue`, [
            ["Risk / Compliance", summary.collaborationCrossModuleCount || 0],
            ["Follow-up", summary.collaborationPendingCount || 0]
          ])}
        </section>
        <section class="panel queue-stage">
          <div class="panel-head">
            <div>
              <strong>Task queue</strong>
            </div>
            <span class="panel-meta">${Number(taskPage.total || 0)} items</span>
          </div>
          <div class="table-wrap">
            <div class="table-shell">
              <table class="table operations-table">
                <thead>
                <tr>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Stage / Status</th>
                  <th>Priority</th>
                  <th>SLA</th>
                  <th>Action</th>
                </tr>
                </thead>
                <tbody>
                ${taskPage.records && taskPage.records.length > 0
                  ? taskPage.records.map(renderOperationsTaskRow).join("")
                  : `<tr><td colspan="7">${renderEmptyRow("No active operations queue items are available in the current environment.")}</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </section>
        <section class="chart-grid">
          <article class="chart-panel">
            <div class="panel-head">
              <div>
                <div class="chart-title">Customer status</div>
                <div class="chart-copy">New, active, and churned customers across the last ${customerChart?.trendWindowDays || 7} days.</div>
              </div>
              <span class="chart-chip">${customerChart?.trendWindowDays || 7} days</span>
            </div>
            <div class="chart-stage" id="customerStatusChart"></div>
          </article>
          <article class="chart-panel">
            <div class="panel-head">
              <div>
                <div class="chart-title">Service pulse</div>
                <div class="chart-copy">Queue movement and decision progress across the last ${pulseChart?.trendWindowDays || 7} days.</div>
              </div>
              <span class="chart-chip">${pulseChart?.trendWindowDays || 7} days</span>
            </div>
            <div class="chart-stage" id="servicePulseChart"></div>
          </article>
        </section>
      </div>
    `;
  }

  function renderWorkbenchPage() {
    if (!state.workbench.caseFilterOptions || !state.workbench.taskFilterOptions) {
      return renderLoadingState("Loading KYB workbench", "Fetching queue summary, filters, and first-page data.");
    }

    const activeTab = state.workbench.activeTab;
    const isCases = activeTab === "cases";
    const summary = isCases ? state.workbench.caseSummary : state.workbench.taskSummary;
    const page = isCases ? state.workbench.casePage : state.workbench.taskPage;

    return `
      <div class="workspace-stack">
        ${isCases ? renderCaseSummaryStrip(summary) : renderTaskSummaryStrip(summary)}
        <div class="panel toolbar-panel">
          <div class="toolbar-row">
            <div class="panel-head-copy">
              <strong>KYB workbench</strong>
              <span>Initial queue state and filter dictionaries are served by the canonical Admin KYB APIs.</span>
            </div>
            <div class="segmented-control">
              <button class="segment-chip${isCases ? " active" : ""}" type="button" data-action="switch-workbench-tab" data-tab="cases">Cases</button>
              <button class="segment-chip${!isCases ? " active" : ""}" type="button" data-action="switch-workbench-tab" data-tab="tasks">Tasks</button>
            </div>
          </div>
          ${isCases ? renderCaseFilters() : renderTaskFilters()}
        </div>
        <div class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>${isCases ? "Case queue" : "Manual review tasks"}</strong>
              <span>${isCases ? "Operations case queue backed by canonical review data." : "Manual review task queue backed by canonical review data."}</span>
            </div>
            <div class="panel-meta">Canonical queue</div>
          </div>
          ${isCases ? renderCaseTable(page) : renderTaskTable(page)}
          ${renderPagination(isCases ? "cases" : "tasks", page)}
        </div>
      </div>
    `;
  }

  function renderCaseDetailPage() {
    const detail = state.caseDetail;
    if (!detail) {
      return renderLoadingState("Loading case detail", "Fetching full KYB context, tasks, documents, and actions.");
    }

    const latestSession = detail.latestSession;
    const checklist = detail.documentChecklist;
    const decisionPanel = detail.decisionPanel;
    const tasks = Array.isArray(detail.manualReviewTasks) ? detail.manualReviewTasks : [];
    const reviewLogs = Array.isArray(detail.reviewLogs) ? detail.reviewLogs : [];
    const bindings = Array.isArray(detail.providerBindings) ? detail.providerBindings : [];
    const events = Array.isArray(detail.providerEvents) ? detail.providerEvents : [];
    const deepLinks = Array.isArray(detail.providerBackofficeLinks) ? detail.providerBackofficeLinks : [];
    const notes = detail.ownershipComplianceNotes;

    return `
      <div class="detail-shell">
        <div class="detail-hero">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>${escapeHtml(detail.pageTitle || detail.reviewId || detail.caseNo || "KYB Case")}</strong>
                <span>${escapeHtml(detail.pageSummary || detail.contextSummary || "")}</span>
              </div>
              <div class="inline-actions">
                ${renderStatusPill(detail.providerLabel || detail.providerCode, "info")}
                ${renderStatusPill(detail.processingStatusLabel || detail.currentStageLabel, "neutral")}
                ${renderStatusPill(detail.decisionStatusLabel || detail.decisionStateLabel, badgeTone(detail.decisionStatusLabel || detail.decisionStateLabel))}
              </div>
            </div>
            <div class="panel-body">
              <div class="info-grid">
                ${renderInfoBlock("Merchant", detail.object?.merchantName || detail.subjectName)}
                ${renderInfoBlock("Review ID", detail.object?.reviewId || detail.reviewId)}
                ${renderInfoBlock("Jurisdiction", detail.object?.jurisdiction || detail.jurisdiction)}
                ${renderInfoBlock("Entity type", detail.object?.entityTypeLabel || detail.entityType)}
                ${renderInfoBlock("Submitted at", formatDateTime(detail.object?.submittedAt || detail.submittedAt))}
                ${renderInfoBlock("Current stage", detail.handlingContext?.currentStageLabel || detail.currentStageLabel)}
                ${renderInfoBlock("Owner", detail.handlingContext?.owner || detail.owner || "Unassigned")}
                ${renderInfoBlock("Latest event", formatDateTime(detail.handlingContext?.latestEventAt || detail.latestEventAt))}
              </div>
              <div style="height:16px"></div>
              <div class="summary-list">
                ${renderSummaryItem("Owner", detail.handlingContext?.ownerSummary || detail.owner || "No current owner", detail.handlingContext?.contextSummary || detail.contextSummary, "info")}
                ${renderSummaryItem("SLA", detail.handlingContext?.slaStateLabel || detail.slaStateLabel || "No SLA state", detail.handlingContext?.slaSummary || "", badgeTone(detail.handlingContext?.slaStateLabel || detail.slaStateLabel))}
                ${renderSummaryItem("Gap", detail.handlingContext?.gapSummary || `${detail.gapCount || 0} unresolved gaps`, detail.documentChecklist?.actionHint || "", detail.gapCount > 0 ? "warn" : "success")}
                ${renderSummaryItem("Decision", detail.handlingContext?.decisionStateLabel || detail.decisionStateLabel || "Pending", detail.handlingContext?.decisionRequirement || detail.decisionPanel?.primaryActionReason || "", badgeTone(detail.decisionStateLabel))}
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Decision panel</strong>
                <span>${escapeHtml(decisionPanel?.readinessSummary || "Use the canonical decision panel guidance to decide the next operator move.")}</span>
              </div>
              <div class="panel-meta">${escapeHtml(decisionPanel?.readinessStatusLabel || "Readiness")}</div>
            </div>
            <div class="panel-body">
              <div class="decision-grid">
                ${renderDecisionCard("Primary action", decisionPanel?.primaryActionLabel || "Review", decisionPanel?.primaryActionReason || detail.contextSummary)}
                ${renderDecisionCard("Request documents", boolText(decisionPanel?.canRequestDocuments), decisionPanel?.requestDocumentsHint || "Ask the merchant for missing material when gaps remain.")}
                ${renderDecisionCard("Approve", boolText(decisionPanel?.canApprove), decisionPanel?.approveHint || "Approve only when gaps are cleared and the case is ready.")}
                ${renderDecisionCard("Reject", boolText(decisionPanel?.canReject), decisionPanel?.rejectHint || "Reject when submitted material cannot satisfy onboarding requirements.")}
              </div>
              <div style="height:16px"></div>
              <div class="inline-actions">
                <button class="btn btn-primary" data-action="decision" data-decision="APPROVED"${decisionPanel?.canApprove ? "" : " disabled"}>Approve</button>
                <button class="btn btn-secondary" data-action="decision" data-decision="NEED_SUPPLEMENT"${decisionPanel?.canRequestDocuments ? "" : " disabled"}>Request documents</button>
                <button class="btn btn-danger" data-action="decision" data-decision="REJECTED"${decisionPanel?.canReject ? "" : " disabled"}>Reject</button>
                <button class="btn btn-secondary" data-action="escalate-case">Escalate</button>
                <button class="btn btn-secondary" data-action="export-case">Export snapshot</button>
                <button class="btn btn-secondary" data-action="copy-text" data-copy="${escapeAttribute(detail.copyValue || detail.reviewId || detail.caseNo || "")}">Copy ID</button>
              </div>
              ${decisionPanel?.blockingReason ? `<div class="auth-message error" style="margin-top:16px;">${escapeHtml(decisionPanel.blockingReason)}</div>` : ""}
            </div>
          </div>
        </div>

        <div class="detail-grid">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Merchant profile</strong>
                <span>${escapeHtml(detail.merchantProfile?.profileCompletenessSummary || detail.merchantProfile?.contactSummary || "Canonical merchant submission profile.")}</span>
              </div>
              <div class="panel-meta">${detail.merchantProfile?.missingFieldCount || 0} missing</div>
            </div>
            <div class="panel-body">
              <div class="info-grid">
                ${renderInfoBlock("Merchant", detail.merchant?.merchantName || detail.object?.merchantName || detail.subjectName)}
                ${renderInfoBlock("Merchant status", detail.merchant?.statusLabel || detail.object?.merchantStatusLabel)}
                ${renderInfoBlock("Registration", detail.merchantProfile?.registrationSummary || detail.object?.jurisdiction)}
                ${renderInfoBlock("Contact", detail.merchantProfile?.contactSummary || "-")}
                ${renderInfoBlock("Legal representative", detail.merchantProfile?.legalRepresentative || "-")}
                ${renderInfoBlock("Contact email", detail.merchantProfile?.contactEmail || "-")}
                ${renderInfoBlock("License", detail.merchantProfile?.licenseStatusLabel || detail.merchantProfile?.licensingSummary || "-")}
                ${renderInfoBlock("Ownership", notes?.ownershipSummaryLabel || "-")}
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Latest session</strong>
                <span>${escapeHtml(latestSession?.activitySummary || "No active provider session on record.")}</span>
              </div>
              <div class="panel-meta">${escapeHtml(latestSession?.sessionStatusLabel || "No session")}</div>
            </div>
            <div class="panel-body">
              <div class="info-grid">
                ${renderInfoBlock("Provider", latestSession?.providerLabel || detail.providerLabel)}
                ${renderInfoBlock("Flow mode", latestSession?.flowModeLabel || "-")}
                ${renderInfoBlock("Session status", latestSession?.sessionStatusLabel || "-")}
                ${renderInfoBlock("Provider reference", latestSession?.providerReferenceSummary || "-")}
                ${renderInfoBlock("Last launched", formatDateTime(latestSession?.lastLaunchedAt))}
                ${renderInfoBlock("Last callback", formatDateTime(latestSession?.lastCallbackAt))}
                ${renderInfoBlock("Expires at", formatDateTime(latestSession?.expireAt))}
                ${renderInfoBlock("Next action", latestSession?.nextActionHint || "-")}
              </div>
            </div>
          </div>
        </div>

        <div class="detail-grid">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Document checklist</strong>
                <span>${escapeHtml(checklist?.summary || "Checklist status derived from the canonical merchant payload.")}</span>
              </div>
              <div class="panel-meta">${escapeHtml(checklist?.overallStatusLabel || "Checklist")}</div>
            </div>
            <div class="panel-body">
              <div class="pill-group">
                ${renderStatusPill(`Submitted ${checklist?.submittedCount || 0}`, "success")}
                ${renderStatusPill(`Missing ${checklist?.missingCount || 0}`, (checklist?.missingCount || 0) > 0 ? "warn" : "neutral")}
                ${renderStatusPill(`Pending review ${checklist?.reviewPendingCount || 0}`, (checklist?.reviewPendingCount || 0) > 0 ? "info" : "neutral")}
              </div>
              <div style="height:16px"></div>
              <div class="summary-list">
                ${renderChecklistGroup("Submitted", checklist?.submittedItems || [])}
                ${renderChecklistGroup("Missing", checklist?.missingItems || [])}
                ${renderChecklistGroup("Review pending", checklist?.reviewPendingItems || [])}
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Ownership and compliance notes</strong>
                <span>${escapeHtml(notes?.complianceSummary || notes?.ownershipSummary || "Structured notes derived from canonical profile metadata.")}</span>
              </div>
              <div class="panel-meta">${escapeHtml(notes?.complianceSummaryLabel || notes?.ownershipSummaryLabel || "Notes")}</div>
            </div>
            <div class="panel-body">
              <div class="summary-list">
                ${(notes?.ownershipItems || []).map((item) => renderSummaryItem(item.label || "Ownership note", item.value || "-", "", "info")).join("")}
                ${(notes?.complianceItems || []).map((item) => renderSummaryItem(item.label || "Compliance note", item.value || "-", "", "warn")).join("")}
                ${!(notes?.ownershipItems?.length || notes?.complianceItems?.length) ? renderEmptyState("No structured notes", "Ownership and compliance note items will appear here once the case carries them.") : ""}
              </div>
            </div>
          </div>
        </div>

        <div class="detail-grid">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Manual review tasks</strong>
                <span>Claim, assign, and mark tasks as viewed directly from the case detail.</span>
              </div>
              <div class="panel-meta">${tasks.length} task(s)</div>
            </div>
            <div class="panel-body">
              <div class="task-stack">
                ${tasks.length ? tasks.map(renderDetailTaskCard).join("") : renderEmptyState("No manual review task", "This case has no open manual review task at the moment.")}
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Review log</strong>
                <span>Provider events and admin actions in one readable timeline.</span>
              </div>
              <div class="panel-meta">${reviewLogs.length} entries</div>
            </div>
            <div class="panel-body">
              <div class="event-stack">
                ${reviewLogs.length ? reviewLogs.map(renderReviewLogCard).join("") : renderEmptyState("No review log", "Timeline entries will appear once provider events or admin actions touch the case.")}
              </div>
            </div>
          </div>
        </div>

        <div class="detail-grid">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Provider bindings and deep links</strong>
                <span>Bindings and backoffice entry points are served by the canonical case detail.</span>
              </div>
              <div class="panel-meta">${bindings.length + deepLinks.length} items</div>
            </div>
            <div class="panel-body">
              <div class="event-stack">
                ${bindings.length ? bindings.map(renderBindingCard).join("") : ""}
                ${deepLinks.length ? deepLinks.map(renderBackofficeLinkCard).join("") : ""}
                ${!(bindings.length || deepLinks.length) ? renderEmptyState("No provider bindings", "Provider binding and backoffice link items will appear here.") : ""}
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <div class="panel-head-copy">
                <strong>Provider events</strong>
                <span>Inspect webhook traffic and processing results without inferring raw provider semantics on the client.</span>
              </div>
              <div class="panel-meta">${events.length} events</div>
            </div>
            <div class="panel-body">
              <div class="event-stack">
                ${events.length ? events.map(renderProviderEventCard).join("") : renderEmptyState("No provider event", "Provider events will appear here once the case receives upstream callbacks.")}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCaseSummaryStrip(summary) {
    return `
      <section class="summary-strip">
        ${renderSummaryCard("Pending review", summary?.pendingReviewCount, "Cases waiting to be handled", "primary", [
          ["Stage", (summary?.stageBuckets || []).slice(0, 2).map((item) => item.label).join(" / ") || "-"],
          ["Overview", summary?.overviewSummary || "-"]
        ])}
        ${renderSummaryCard("Near SLA", summary?.nearSlaCount, "Cases close to breach", "warn", [
          ["SLA watch", (summary?.slaBuckets || []).find((item) => item.value > 0)?.label || "-"],
          ["Focus", "Time-sensitive"]
        ])}
        ${renderSummaryCard("Supplements", summary?.supplementsCount, "Cases asking merchants for more material", "danger", [
          ["Queue", "Manual follow-up"],
          ["Return", "Merchant-side resubmission"]
        ])}
        ${renderSummaryCard("Decision due", summary?.decisionDueCount, "Cases ready for operator decision", "ok", [
          ["Decision", "Approve / Reject / Supplement"],
          ["Truth source", "Canonical detail"]
        ])}
      </section>
    `;
  }

  function renderTaskSummaryStrip(summary) {
    return `
      <section class="summary-strip">
        ${renderSummaryCard("Open tasks", summary?.openTaskCount, "Tasks currently visible to operators", "primary", [
          ["Assigned", summary?.assignedCount || 0],
          ["Unassigned", summary?.unassignedCount || 0]
        ])}
        ${renderSummaryCard("Viewed", summary?.viewedCount, "Tasks already acknowledged", "ok", [
          ["Unviewed", summary?.unviewedCount || 0],
          ["Near SLA", summary?.nearSlaCount || 0]
        ])}
        ${renderSummaryCard("Stage mix", (summary?.stageBuckets || []).find((item) => item.value > 0)?.value || 0, "Top live queue bucket", "warn", [
          ["Label", (summary?.stageBuckets || []).find((item) => item.value > 0)?.label || "-"],
          ["Overview", summary?.overviewSummary || "-"]
        ])}
        ${renderSummaryCard("Task status", (summary?.taskStatusBuckets || []).find((item) => item.value > 0)?.value || 0, "Current dominant task state", "danger", [
          ["Label", (summary?.taskStatusBuckets || []).find((item) => item.value > 0)?.label || "-"],
          ["Watch", (summary?.slaBuckets || []).find((item) => item.value > 0)?.label || "-"]
        ])}
      </section>
    `;
  }

  function renderCaseFilters() {
    const filters = state.workbench.caseFilters;
    const options = state.workbench.caseFilterOptions;
    return `
      <form class="toolbar-row" data-form="case-filters">
        <div class="filter-grid">
          ${renderSelectField("View", "view", filters.view, options?.views || [])}
          ${renderSelectField("Stage", "currentStage", filters.currentStage, options?.currentStages || [])}
          ${renderSelectField("Priority", "priorityLevel", filters.priorityLevel, options?.priorityLevels || [])}
          ${renderSelectField("SLA", "slaState", filters.slaState, options?.slaStates || [])}
          ${renderSelectField("Provider", "providerCode", filters.providerCode, options?.providers || [])}
          ${renderSelectField("Role", "assignedRole", filters.assignedRole, options?.assignedRoles || [])}
          <input class="form-input" name="ownerKeyword" value="${escapeAttribute(filters.ownerKeyword || "")}" placeholder="Owner keyword">
          <input class="form-input" name="caseNo" value="${escapeAttribute(filters.caseNo || "")}" placeholder="Case no">
          <input class="form-input" name="merchantName" value="${escapeAttribute(filters.merchantName || "")}" placeholder="Merchant name">
        </div>
        <div class="toolbar-actions">
          <button class="btn btn-primary" type="submit">Apply filters</button>
          <button class="btn btn-secondary" type="button" data-action="reset-case-filters">Reset</button>
        </div>
      </form>
    `;
  }

  function renderTaskFilters() {
    const filters = state.workbench.taskFilters;
    const options = state.workbench.taskFilterOptions;
    return `
      <form class="toolbar-row" data-form="task-filters">
        <div class="filter-grid">
          ${renderSelectField("Task status", "taskStatus", filters.taskStatus, options?.taskStatuses || [])}
          ${renderSelectField("Stage", "currentStage", filters.currentStage, options?.currentStages || [])}
          ${renderSelectField("Priority", "priorityLevel", filters.priorityLevel, options?.priorityLevels || [])}
          ${renderSelectField("SLA", "slaState", filters.slaState, options?.slaStates || [])}
          ${renderSelectField("Role", "assignedRole", filters.assignedRole, options?.assignedRoles || [])}
          <input class="form-input" name="ownerKeyword" value="${escapeAttribute(filters.ownerKeyword || "")}" placeholder="Owner keyword">
          <input class="form-input" name="caseNo" value="${escapeAttribute(filters.caseNo || "")}" placeholder="Case no">
          <input class="form-input" name="merchantName" value="${escapeAttribute(filters.merchantName || "")}" placeholder="Merchant name">
        </div>
        <div class="toolbar-actions">
          <button class="btn btn-primary" type="submit">Apply filters</button>
          <button class="btn btn-secondary" type="button" data-action="reset-task-filters">Reset</button>
        </div>
      </form>
    `;
  }

  function renderCaseTable(page) {
    const records = Array.isArray(page?.records) ? page.records : [];
    return `
      <div class="table-shell">
        <div class="table-scroll">
          <table class="table">
            <thead>
            <tr>
              <th>Case</th>
              <th>Merchant</th>
              <th>Stage</th>
              <th>Priority</th>
              <th>SLA</th>
              <th>Owner</th>
              <th>Submitted</th>
              <th>Action</th>
            </tr>
            </thead>
            <tbody>
            ${records.length ? records.map(renderCaseRow).join("") : `<tr><td colspan="8">${renderEmptyRow("No case matched the current filters.")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTaskTable(page) {
    const records = Array.isArray(page?.records) ? page.records : [];
    return `
      <div class="table-shell">
        <div class="table-scroll">
          <table class="table">
            <thead>
            <tr>
              <th>Task</th>
              <th>Merchant</th>
              <th>Status</th>
              <th>Stage</th>
              <th>SLA</th>
              <th>Owner</th>
              <th>Due</th>
              <th>Action</th>
            </tr>
            </thead>
            <tbody>
            ${records.length ? records.map(renderTaskRow).join("") : `<tr><td colspan="8">${renderEmptyRow("No task matched the current filters.")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderPagination(target, page) {
    const current = Number(page?.current || state.workbench[target === "cases" ? "caseFilters" : "taskFilters"].pageNum || 1);
    const size = Number(page?.size || state.workbench[target === "cases" ? "caseFilters" : "taskFilters"].pageSize || 10);
    const total = Number(page?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / Math.max(size, 1)));
    return `
      <div class="pagination">
        <div class="pagination-copy">Page ${current} / ${totalPages}, total ${total} item(s)</div>
        <div class="pagination-actions">
          <button class="btn btn-secondary btn-sm" data-action="paginate" data-target="${target}" data-page="${Math.max(1, current - 1)}"${current <= 1 ? " disabled" : ""}>Previous</button>
          <button class="btn btn-secondary btn-sm" data-action="paginate" data-target="${target}" data-page="${Math.min(totalPages, current + 1)}"${current >= totalPages ? " disabled" : ""}>Next</button>
        </div>
      </div>
    `;
  }

  function renderOperationsTaskRow(item) {
    return `
      <tr>
        <td>${escapeHtml(formatQueueTime(item.queueTime))}</td>
        <td><span class="type-badge">${escapeHtml(formatTaskType(item.taskType))}</span></td>
        <td>
          <div class="row-title">
            <strong>${escapeHtml(item.merchantOrItemName || "-")}</strong>
            <span>${escapeHtml(translateUiText(item.referenceNo || item.contextSummary || "-"))}</span>
          </div>
        </td>
        <td><span class="stage-badge ${badgeClass(item.currentStageOrStatus)}">${escapeHtml(translateUiText(item.currentStageOrStatus || "-"))}</span></td>
        <td><span class="priority-badge ${badgeClass(item.priorityLevel)}">${escapeHtml(formatEnumLabel(item.priorityLevel))}</span></td>
        <td><span class="sla-badge ${slaBadgeClass(item.slaState)}">${escapeHtml(formatEnumLabel(item.slaState))}</span></td>
        <td>
          <div class="table-actions">
            <button class="btn btn-secondary btn-sm" data-action="open-operations-item" data-target="${escapeAttribute(item.actionTarget || "")}" data-reference="${escapeAttribute(item.referenceNo || "")}">Review</button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderCaseRow(item) {
    return `
      <tr>
        <td>
          <div class="row-title">
            <strong>${escapeHtml(item.rowTitle || item.caseNo || item.reviewId || "-")}</strong>
            <span>${escapeHtml(item.rowSummary || item.contextSummary || "-")}</span>
          </div>
        </td>
        <td>${escapeHtml(item.merchantName || "-")}</td>
        <td>${renderStatusPill(item.currentStageLabel || item.processingStatusLabel || "-", badgeTone(item.currentStageLabel || item.processingStatusLabel))}</td>
        <td>${renderStatusPill(item.priorityLevelLabel || "-", badgeTone(item.priorityLevelLabel))}</td>
        <td>${renderStatusPill(item.slaStateLabel || "-", badgeTone(item.slaStateLabel))}</td>
        <td>${escapeHtml(item.owner || "Unassigned")}</td>
        <td>${escapeHtml(formatDateTime(item.submittedAt))}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn-secondary btn-sm" data-action="open-case" data-case-id="${item.id}">Open</button>
            <button class="btn btn-secondary btn-sm" data-action="copy-text" data-copy="${escapeAttribute(item.copyValue || item.reviewId || item.caseNo || "")}">Copy</button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderTaskRow(item) {
    return `
      <tr>
        <td>
          <div class="row-title">
            <strong>${escapeHtml(item.rowTitle || item.taskNo || "-")}</strong>
            <span>${escapeHtml(item.rowSummary || item.contextSummary || "-")}</span>
          </div>
        </td>
        <td>${escapeHtml(item.merchantName || "-")}</td>
        <td>${renderStatusPill(item.taskStatusLabel || "-", badgeTone(item.taskStatusLabel))}</td>
        <td>${renderStatusPill(item.currentStageLabel || "-", badgeTone(item.currentStageLabel))}</td>
        <td>${renderStatusPill(item.slaStateLabel || "-", badgeTone(item.slaStateLabel))}</td>
        <td>${escapeHtml(item.owner || "Unassigned")}</td>
        <td>${escapeHtml(formatDateTime(item.dueAt))}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn-secondary btn-sm" data-action="open-case" data-case-id="${item.complianceCaseId}">Open</button>
            <button class="btn btn-secondary btn-sm" data-action="task-claim" data-task-id="${item.id}"${item.claimAvailable ? "" : " disabled"}>Claim</button>
            <button class="btn btn-secondary btn-sm" data-action="task-mark-viewed" data-task-id="${item.id}"${item.markViewedAvailable ? "" : " disabled"}>Viewed</button>
            <button class="btn btn-secondary btn-sm" data-action="task-assign" data-task-id="${item.id}">Assign</button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderDetailTaskCard(task) {
    return `
      <div class="task-card">
        <div class="task-card-head">
          <div>
            <div class="card-main">${escapeHtml(task.taskNo || task.taskTypeLabel || "Manual review task")}</div>
            <div class="card-sub">${escapeHtml(task.taskStateSummary || task.contextSummary || "-")}</div>
          </div>
          <div class="pill-group">
            ${renderStatusPill(task.taskStatusLabel || "-", badgeTone(task.taskStatusLabel))}
            ${renderStatusPill(task.slaStateLabel || "-", badgeTone(task.slaStateLabel))}
          </div>
        </div>
        <div class="info-grid">
          ${renderInfoBlock("Owner", task.owner || "Unassigned")}
          ${renderInfoBlock("Assignment", task.assignmentSummary || "-")}
          ${renderInfoBlock("Viewed", task.viewStateSummary || "-")}
          ${renderInfoBlock("Decision", task.decisionSummary || "-")}
        </div>
        <div class="inline-actions">
          <button class="btn btn-secondary btn-sm" data-action="task-claim" data-task-id="${task.id}"${task.claimAvailable ? "" : " disabled"}>Claim</button>
          <button class="btn btn-secondary btn-sm" data-action="task-mark-viewed" data-task-id="${task.id}"${task.markViewedAvailable ? "" : " disabled"}>Mark viewed</button>
          <button class="btn btn-secondary btn-sm" data-action="task-assign" data-task-id="${task.id}">Assign</button>
          <button class="btn btn-secondary btn-sm" data-action="export-task" data-task-id="${task.id}">Export</button>
          <button class="btn btn-secondary btn-sm" data-action="copy-text" data-copy="${escapeAttribute(task.copyValue || task.taskNo || "")}">Copy ID</button>
        </div>
      </div>
    `;
  }

  function renderReviewLogCard(item) {
    return `
      <div class="event-card">
        <div class="event-card-head">
          <div>
            <div class="card-main">${escapeHtml(item.displayAction || item.actionCategoryLabel || item.actionCategory || "Event")}</div>
            <div class="card-sub">${escapeHtml(item.displayResult || item.detail || item.actor || item.sourceTypeLabel || "-")}</div>
          </div>
          <div class="pill-group">
            ${renderStatusPill(item.sourceTypeLabel || item.sourceType || "-", "info")}
            ${renderStatusPill(formatDateTime(item.eventTime), "neutral")}
          </div>
        </div>
      </div>
    `;
  }

  function renderBindingCard(item) {
    return `
      <div class="event-card">
        <div class="event-card-head">
          <div>
            <div class="card-main">${escapeHtml(item.providerLabel || item.providerCode || "Provider binding")}</div>
            <div class="card-sub">${escapeHtml(item.bindingStatusSummary || item.providerObjectTypeLabel || item.providerObjectId || "-")}</div>
          </div>
          <div class="pill-group">
            ${renderStatusPill(item.bindingTypeLabel || item.bindingType || "-", "info")}
            ${renderStatusPill(item.bindingStatusLabel || item.bindingStatus || "-", badgeTone(item.bindingStatusLabel || item.bindingStatus))}
          </div>
        </div>
      </div>
    `;
  }

  function renderBackofficeLinkCard(item) {
    return `
      <div class="event-card">
        <div class="event-card-head">
          <div>
            <div class="card-main">${escapeHtml(item.providerLabel || item.providerCode || "Backoffice link")}</div>
            <div class="card-sub">${escapeHtml(item.linkSummary || item.url || "-")}</div>
          </div>
          <div class="inline-actions">
            <button class="btn btn-secondary btn-sm" data-action="open-link" data-url="${escapeAttribute(item.url || "")}">Open</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderProviderEventCard(item) {
    return `
      <div class="event-card">
        <div class="event-card-head">
          <div>
            <div class="card-main">${escapeHtml(item.displayEventType || item.eventType || "Provider event")}</div>
            <div class="card-sub">${escapeHtml(item.eventSummary || item.processingSummary || item.integritySummary || "-")}</div>
          </div>
          <div class="pill-group">
            ${renderStatusPill(item.eventSourceLabel || item.eventSource || "-", "info")}
            ${renderStatusPill(item.processedStatusLabel || item.processedStatus || "-", badgeTone(item.processedStatusLabel || item.processedStatus))}
          </div>
        </div>
      </div>
    `;
  }

  function renderChecklistGroup(title, items) {
    if (!items.length) {
      return "";
    }
    return `
      <div class="summary-item">
        <div class="summary-item-head">
          <div>
            <div class="card-main">${escapeHtml(title)}</div>
            <div class="card-sub">${items.length} item(s)</div>
          </div>
        </div>
        <div class="summary-list">
          ${items.map((item) => renderSummaryItem(item.label || item.typeLabel || "Item", item.itemSummary || item.statusLabel || "-", item.note || item.url || "", badgeTone(item.statusLabel || item.status))).join("")}
        </div>
      </div>
    `;
  }

  function renderSummaryCard(label, value, subcopy, tone, stats) {
    return `
      <div class="summary-card ${tone}">
        <div class="summary-label">${escapeHtml(translateUiText(label))}</div>
        <div class="summary-value">${escapeHtml(toDisplayValue(value))}</div>
        <div class="summary-subcopy">${escapeHtml(translateUiText(subcopy))}</div>
        <div class="summary-stats">
          ${(stats || []).map(([statLabel, statValue]) => `
            <div class="summary-stat">
              <div class="summary-stat-label">${escapeHtml(translateUiText(statLabel))}</div>
              <div class="summary-stat-value">${escapeHtml(translateUiText(toDisplayValue(statValue)))}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderMetricCard(label, value, meta, stats) {
    return `
      <div class="metric-card">
        <div class="metric-label">${escapeHtml(translateUiText(label))}</div>
        <strong>${escapeHtml(toDisplayValue(value))}</strong>
        <div class="metric-meta">${escapeHtml(translateUiText(meta))}</div>
        <div class="metric-stats">
          ${(stats || []).map(([statLabel, statValue]) => `
            <div class="metric-stat">
              <div class="metric-stat-label">${escapeHtml(translateUiText(statLabel))}</div>
              <div class="metric-stat-value">${escapeHtml(translateUiText(toDisplayValue(statValue)))}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderDecisionCard(label, title, copy) {
    return `
      <div class="decision-card">
        <h4>${escapeHtml(translateUiText(label))}</h4>
        <div class="card-main">${escapeHtml(translateUiText(title || "-"))}</div>
        <p>${escapeHtml(translateUiText(copy || "-"))}</p>
      </div>
    `;
  }

  function renderSummaryItem(title, subtitle, note, tone) {
    return `
      <div class="summary-item">
        <div class="summary-item-head">
          <div>
            <div class="card-main">${escapeHtml(translateUiText(title || "-"))}</div>
            <div class="card-sub">${escapeHtml(translateUiText(subtitle || "-"))}</div>
          </div>
          ${renderStatusPill(title && title.length < 32 ? title : "Info", tone)}
        </div>
        ${note ? `<div class="card-sub">${escapeHtml(translateUiText(note))}</div>` : ""}
      </div>
    `;
  }

  function renderInfoBlock(label, value) {
    return `
      <div class="info-block">
        <label>${escapeHtml(label)}</label>
        <strong>${escapeHtml(translateUiText(value || "-"))}</strong>
      </div>
    `;
  }

  function renderDistributionPanel(items, title) {
    if (!items.length) {
      return renderEmptyState(title || "Distribution unavailable", "No distribution data available.");
    }
    const max = Math.max(...items.map((item) => Number(item.value || 0)), 1);
    return `
      ${title ? `<div class="section-label" style="margin-bottom:10px;">${escapeHtml(translateUiText(title))}</div>` : ""}
      <div class="bar-stack">
        ${items.map((item) => `
          <div class="bar-item">
            <div class="bar-label">
              <span>${escapeHtml(translateUiText(item.label || item.key || "-"))}</span>
              <strong>${escapeHtml(toDisplayValue(item.value))}</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${Math.max(6, Math.round((Number(item.value || 0) / max) * 100))}%"></div>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderTrendPanel(seriesList) {
    if (!seriesList.length) {
      return renderEmptyState("No trend data", "Trend series will appear here once chart data becomes available.");
    }
    const max = Math.max(...seriesList.flatMap((series) => (series.points || []).map((point) => Number(point.value || 0))), 1);
    return `
      <div class="mini-trend">
        ${seriesList.map((series, index) => `
          <div class="mini-trend-series" title="${escapeAttribute(series.label || series.key || "")}">
            ${(series.points || []).map((point) => `
              <div class="mini-trend-column">
                <div class="mini-trend-bar" style="height:${Math.max(4, Math.round((Number(point.value || 0) / max) * 100))}%"></div>
              </div>
            `).join("")}
          </div>
        `).join("")}
      </div>
      <div class="mini-trend-legend">
        ${seriesList.map((series, index) => `
          <div class="legend-item">
            <i style="background:${legendColor(index)};"></i>
            <span>${escapeHtml(translateUiText(series.label || series.key || "-"))}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderSelectField(label, name, value, options) {
    return `
      <div class="field-grid" style="min-width:160px;">
        <label for="${escapeAttribute(name)}">${escapeHtml(label)}</label>
        <select class="form-select" id="${escapeAttribute(name)}" name="${escapeAttribute(name)}">
          <option value="">All</option>
          ${(options || []).map((item) => `<option value="${escapeAttribute(item.code || "")}"${String(value || "") === String(item.code || "") ? " selected" : ""}>${escapeHtml(translateUiText(item.label || item.code || ""))}</option>`).join("")}
        </select>
      </div>
    `;
  }

  function renderSidebarLink(routeName, label, icon, badge) {
    const active = state.route.name === routeName || (routeName === "kyb-workbench" && state.route.name === "kyb-case-detail");
    const hash = routeName === "home" ? "#/home" : "#/kyb";
    return `
      <a class="nav-item${active ? " active" : ""}" href="${hash}">
        <span class="nav-item-copy${icon ? "" : " text-only"}">
          ${icon ? navIcon(icon) : ""}
          <span>${escapeHtml(label)}</span>
        </span>
        ${badge ? `<span class="nav-badge warn">${escapeHtml(badge)}</span>` : ""}
      </a>
    `;
  }

  function renderStaticNavItem(label, badge) {
    return `
      <a class="nav-item is-disabled" href="#" aria-disabled="true">
        <span class="nav-item-copy text-only">
          <span>${escapeHtml(label)}</span>
        </span>
        ${badge ? `<span class="nav-badge">${escapeHtml(badge)}</span>` : ""}
      </a>
    `;
  }

  function renderSidebarUserMenu(userName, userRole, userEmail) {
    return `
      <div class="sidebar-user-shell${state.ui.userMenuOpen ? " is-open" : ""}">
        <button class="sidebar-user" type="button" data-action="toggle-user-menu" aria-expanded="${state.ui.userMenuOpen ? "true" : "false"}">
          <div class="user-avatar">${getUserInitials()}</div>
          <div class="user-info">
            <div class="user-name">${escapeHtml(userName)}</div>
            <div class="user-role">${escapeHtml(userRole)}</div>
          </div>
          <div class="user-menu-caret">${state.ui.userMenuOpen ? "▴" : "▾"}</div>
        </button>
        <div class="user-menu-panel">
          <div class="user-menu-head">
            <div class="user-menu-name">${escapeHtml(userName)}</div>
            <div class="user-menu-meta">${escapeHtml(userRole)}${userEmail ? ` · ${escapeHtml(userEmail)}` : ""}</div>
          </div>
          <button class="user-menu-item" type="button" data-action="open-security-center">Security</button>
          <button class="user-menu-item" type="button" data-action="logout">Sign out</button>
        </div>
      </div>
    `;
  }

  function renderPrincipleCard(title, copy, icon) {
    return `
      <div class="principle-card">
        <div class="principle-icon">${icon}</div>
        <div class="principle-copy">
          <strong>${escapeHtml(title)}</strong>
          <span>${escapeHtml(copy)}</span>
        </div>
      </div>
    `;
  }

  function renderLoadingState(title, subtitle) {
    return `
      <div class="panel">
        <div class="empty-state">
          <strong>${escapeHtml(title || "Loading")}</strong>
          <span>${escapeHtml(subtitle || "Preparing the current workspace view.")}</span>
        </div>
      </div>
    `;
  }

  function renderEmptyState(title, subtitle) {
    return `
      <div class="empty-state">
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(subtitle)}</span>
      </div>
    `;
  }

  function renderEmptyRow(copy) {
    return `<div class="empty-state" style="padding:20px 0;"><span>${escapeHtml(copy)}</span></div>`;
  }

  function renderStatusPill(label, tone) {
    return `<span class="status-pill ${tone || "neutral"}">${escapeHtml(translateUiText(label || "-"))}</span>`;
  }

  function renderToast() {
    const existing = document.querySelector(".toast-stack");
    if (existing) {
      existing.remove();
    }
    if (!state.ui.toast) {
      return;
    }
    const container = document.createElement("div");
    container.className = "toast-stack";
    container.innerHTML = `
      <div class="toast ${state.ui.toast.type}">
        <strong>${escapeHtml(state.ui.toast.title)}</strong>
        <span>${escapeHtml(state.ui.toast.message)}</span>
      </div>
    `;
    document.body.appendChild(container);
  }

  function renderModal() {
    const existing = document.querySelector(".modal-layer");
    if (existing) {
      existing.remove();
    }
    if (!state.ui.modal) {
      return;
    }
    const modal = document.createElement("div");
    modal.className = "modal-layer";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <div>
            <h3>${escapeHtml(state.ui.modal.title)}</h3>
            <p>${escapeHtml(state.ui.modal.description || "")}</p>
          </div>
          <button class="btn btn-secondary btn-sm" data-action="close-modal">Close</button>
        </div>
        <form class="modal-body" data-form="${escapeAttribute(state.ui.modal.form)}">
          ${(state.ui.modal.fields || []).map(renderModalField).join("")}
          <div class="modal-foot">
            <button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>
            <button class="btn btn-primary" type="submit">${escapeHtml(state.ui.modal.submitLabel || "Submit")}</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function renderModalField(field) {
    const required = field.required ? " required" : "";
    const value = field.value == null ? "" : String(field.value);
    if (field.type === "textarea") {
      return `
        <div class="field-grid">
          <label for="${escapeAttribute(field.name)}">${escapeHtml(field.label)}</label>
          <textarea class="form-input" id="${escapeAttribute(field.name)}" name="${escapeAttribute(field.name)}" rows="4"${required}>${escapeHtml(value)}</textarea>
        </div>
      `;
    }
    if (field.type === "select") {
      return `
        <div class="field-grid">
          <label for="${escapeAttribute(field.name)}">${escapeHtml(field.label)}</label>
          <select class="form-select" id="${escapeAttribute(field.name)}" name="${escapeAttribute(field.name)}"${required}>
            <option value="">Select</option>
            ${(field.options || []).map((option) => `<option value="${escapeAttribute(option.value)}"${String(option.value) === value ? " selected" : ""}>${escapeHtml(translateUiText(option.label))}</option>`).join("")}
          </select>
        </div>
      `;
    }
    return `
      <div class="field-grid">
        <label for="${escapeAttribute(field.name)}">${escapeHtml(field.label)}</label>
        <input class="form-input" id="${escapeAttribute(field.name)}" name="${escapeAttribute(field.name)}" type="${escapeAttribute(field.type || "text")}" value="${escapeAttribute(value)}"${required}>
      </div>
    `;
  }

  async function onSubmit(event) {
    const form = event.target.closest("form[data-form]");
    if (!form) {
      return;
    }
    event.preventDefault();
    const formName = form.getAttribute("data-form");
    try {
      if (formName === "login") {
        await submitLogin(form);
        return;
      }
      if (formName === "mfa-setup") {
        await submitMfaSetup(form);
        return;
      }
      if (formName === "mfa-challenge") {
        await submitMfaChallenge(form);
        return;
      }
      if (formName === "case-filters") {
        applyCaseFilters(new FormData(form));
        return;
      }
      if (formName === "task-filters") {
        applyTaskFilters(new FormData(form));
        return;
      }
      if (formName === "decision-modal") {
        await submitDecisionModal(new FormData(form));
        return;
      }
      if (formName === "escalate-modal") {
        await submitEscalateModal(new FormData(form));
        return;
      }
      if (formName === "assign-task-modal") {
        await submitAssignTaskModal(new FormData(form));
        return;
      }
      if (formName === "access-request-modal") {
        await submitAccessRequestModal(new FormData(form));
      }
    } catch (error) {
      console.error(error);
      showToast("error", "Action failed", getErrorMessage(error));
      render();
    }
  }

  async function submitLogin(form) {
    const formData = new FormData(form);
    const account = String(formData.get("email") || "").trim();
    state.ui.error = "";
    state.ui.busy = true;
    render();
    try {
      const result = await loginWithPassword({
        account,
        password: String(formData.get("password") || "").trim(),
        type: "PASSWORD"
      });
      if (result.kind === "mfa") {
        state.mfa = {
          token: result.mfaToken,
          totp: !!result.totp,
          passkey: !!result.passkey,
          email: account,
          setup: null,
          recoveryCode: "",
          recoveryAcknowledged: false
        };
        persistMfaState(state.mfa);
        showToast("info", "Security setup required", result.totp || result.passkey
          ? "Complete the MFA challenge to finish signing in."
          : "Set up TOTP before you can enter the admin workspace.");
        replaceHash(resolvePendingMfaHash());
        state.route = parseRoute(window.location.hash);
        return;
      }
      finalizeAuthenticatedSession(result, null);
      showToast("success", "Signed in", "You are now routed into the operations workspace.");
      await loadCurrentRouteData(true);
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function submitMfaSetup(form) {
    const formData = new FormData(form);
    const code = String(formData.get("code") || "").trim();
    if (!code) {
      throw new Error("Enter the 6-digit verification code from your authenticator app.");
    }
    state.ui.error = "";
    state.ui.busy = true;
    render();
    try {
      const response = await apiPost("/v1/auth/mfa/settings/totp/enable", {
        mfaToken: state.mfa?.token || "",
        code
      }, false);
      state.mfa = {
        ...state.mfa,
        totp: true,
        recoveryCode: response?.recoveryCode || "",
        recoveryAcknowledged: false
      };
      persistMfaState(state.mfa);
      showToast("success", "TOTP enabled", "Save the recovery codes before continuing to the verification step.");
    } catch (error) {
      if (handlePendingMfaError(error)) {
        return;
      }
      throw error;
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function submitMfaChallenge(form) {
    const formData = new FormData(form);
    const code = String(formData.get("code") || "").trim();
    if (!code) {
      throw new Error("Enter the 6-digit authentication code to finish signing in.");
    }
    state.ui.error = "";
    state.ui.busy = true;
    render();
    try {
      const auth = await verifyTotpChallenge(code);
      finalizeAuthenticatedSession(auth, state.mfa);
      showToast("success", "Admin session ready", "Multi-factor verification completed.");
      await loadCurrentRouteData(true);
    } catch (error) {
      if (handlePendingMfaError(error)) {
        return;
      }
      throw error;
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  function applyCaseFilters(formData) {
    state.workbench.caseFilters = {
      ...state.workbench.caseFilters,
      pageNum: 1,
      pageSize: Number(state.workbench.caseFilters.pageSize || 10),
      view: String(formData.get("view") || ""),
      currentStage: String(formData.get("currentStage") || ""),
      priorityLevel: String(formData.get("priorityLevel") || ""),
      slaState: String(formData.get("slaState") || ""),
      providerCode: String(formData.get("providerCode") || ""),
      assignedRole: String(formData.get("assignedRole") || ""),
      ownerKeyword: String(formData.get("ownerKeyword") || "").trim(),
      caseNo: String(formData.get("caseNo") || "").trim(),
      merchantName: String(formData.get("merchantName") || "").trim()
    };
    state.workbench.dirtyCasePage = true;
    persistWorkbenchUiState();
    loadCurrentRouteData(false).then(render);
  }

  function applyTaskFilters(formData) {
    state.workbench.taskFilters = {
      ...state.workbench.taskFilters,
      pageNum: 1,
      pageSize: Number(state.workbench.taskFilters.pageSize || 10),
      taskStatus: String(formData.get("taskStatus") || ""),
      currentStage: String(formData.get("currentStage") || ""),
      priorityLevel: String(formData.get("priorityLevel") || ""),
      slaState: String(formData.get("slaState") || ""),
      assignedRole: String(formData.get("assignedRole") || ""),
      ownerKeyword: String(formData.get("ownerKeyword") || "").trim(),
      caseNo: String(formData.get("caseNo") || "").trim(),
      merchantName: String(formData.get("merchantName") || "").trim()
    };
    state.workbench.dirtyTaskPage = true;
    persistWorkbenchUiState();
    loadCurrentRouteData(false).then(render);
  }

  async function submitDecisionModal(formData) {
    const decision = state.ui.modal?.decision;
    const reason = String(formData.get("reason") || "").trim();
    if (!decision) {
      return;
    }
    const caseId = state.caseDetail?.id;
    const path = decision === "APPROVED"
      ? `/api/v1/admin/kyb/cases/${caseId}/approve`
      : decision === "REJECTED"
        ? `/api/v1/admin/kyb/cases/${caseId}/reject`
        : `/api/v1/admin/kyb/cases/${caseId}/request-documents`;
    state.ui.busy = true;
    render();
    try {
      state.caseDetail = await apiPost(path, { reason });
      closeModal();
      showToast("success", "Decision saved", `Case moved via ${decision}.`);
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function submitEscalateModal(formData) {
    const caseId = state.caseDetail?.id;
    const payload = {
      reason: String(formData.get("reason") || "").trim(),
      assignedRole: normalizeBlank(formData.get("assignedRole")),
      assignedUserId: parseNullableNumber(formData.get("assignedUserId")),
      dueAt: normalizeBlank(formData.get("dueAt"))
    };
    state.ui.busy = true;
    render();
    try {
      state.caseDetail = await apiPost(`/api/v1/admin/kyb/cases/${caseId}/escalate`, payload);
      closeModal();
      showToast("success", "Case escalated", "Manual review escalation is now reflected in the case detail.");
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function submitAssignTaskModal(formData) {
    const taskId = state.ui.modal?.taskId;
    if (!taskId) {
      return;
    }
    const payload = {
      assignedRole: normalizeBlank(formData.get("assignedRole")),
      assignedUserId: parseNullableNumber(formData.get("assignedUserId")),
      dueAt: normalizeBlank(formData.get("dueAt")),
      reason: String(formData.get("reason") || "").trim()
    };
    state.ui.busy = true;
    render();
    try {
      await apiPost(`/api/v1/admin/kyb/tasks/${taskId}/assign`, payload);
      closeModal();
      showToast("success", "Task assigned", "Manual review task assignment has been updated.");
      if (state.route.name === "kyb-case-detail") {
        await loadCaseDetail(state.caseDetail.id, true);
      } else {
        state.workbench.dirtyTaskPage = true;
        await loadCurrentRouteData(false);
      }
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function submitAccessRequestModal(formData) {
    const email = String(formData.get("workEmail") || "").trim();
    const team = String(formData.get("team") || "").trim();
    closeModal();
    showToast("error", "Access request not wired", `No backend endpoint is connected yet for ${email || "this"} access request${team ? ` (${team})` : ""}.`);
  }

  async function onClick(event) {
    const actionNode = event.target.closest("[data-action]");
    if (!actionNode) {
      if (state.ui.userMenuOpen && !event.target.closest(".sidebar-user-shell")) {
        state.ui.userMenuOpen = false;
        render();
      }
      return;
    }
    event.preventDefault();
    const action = actionNode.getAttribute("data-action");
    try {
      if (action === "toggle-user-menu") {
        state.ui.userMenuOpen = !state.ui.userMenuOpen;
        render();
        return;
      }
      if (action === "open-security-center") {
        state.ui.userMenuOpen = false;
        replaceHash("#/security");
        return;
      }
      if (action === "logout") {
        clearAuthState();
        return;
      }
      if (action === "passkey-signin") {
        showToast("error", "Passkey not available here", "This admin flow currently uses your password first, then offers passkey as an MFA challenge or an optional registration inside Security.");
        return;
      }
      if (action === "acknowledge-recovery-codes") {
        state.mfa = {
          ...state.mfa,
          recoveryAcknowledged: actionNode.checked
        };
        persistMfaState(state.mfa);
        render();
        return;
      }
      if (action === "continue-to-mfa-challenge") {
        replaceHash("#/auth/mfa/challenge");
        return;
      }
      if (action === "verify-passkey") {
        await verifyPendingPasskeyChallenge();
        return;
      }
      if (action === "refresh-recovery-codes") {
        await refreshRecoveryCodes();
        return;
      }
      if (action === "register-passkey") {
        await registerPasskey();
        return;
      }
      if (action === "open-access-request") {
        openAccessRequestModal();
        return;
      }
      if (action === "refresh-page") {
        await loadCurrentRouteData(true);
        render();
        return;
      }
      if (action === "go-workbench") {
        replaceHash("#/kyb");
        return;
      }
      if (action === "switch-workbench-tab") {
        state.workbench.activeTab = actionNode.getAttribute("data-tab") || "cases";
        persistWorkbenchUiState();
        render();
        return;
      }
      if (action === "reset-case-filters") {
        state.workbench.caseFilters = { ...DEFAULT_CASE_FILTERS };
        state.workbench.dirtyCasePage = true;
        persistWorkbenchUiState();
        await loadCurrentRouteData(false);
        render();
        return;
      }
      if (action === "reset-task-filters") {
        state.workbench.taskFilters = { ...DEFAULT_TASK_FILTERS };
        state.workbench.dirtyTaskPage = true;
        persistWorkbenchUiState();
        await loadCurrentRouteData(false);
        render();
        return;
      }
      if (action === "paginate") {
        await paginate(actionNode);
        return;
      }
      if (action === "open-case") {
        const caseId = actionNode.getAttribute("data-case-id");
        if (caseId) {
          replaceHash(`#/kyb/cases/${caseId}`);
        }
        return;
      }
      if (action === "open-operations-item") {
        const target = actionNode.getAttribute("data-target");
        const extractedCaseId = extractCaseId(target);
        if (extractedCaseId) {
          replaceHash(`#/kyb/cases/${extractedCaseId}`);
        } else {
          replaceHash("#/kyb");
        }
        return;
      }
      if (action === "decision") {
        openDecisionModal(actionNode.getAttribute("data-decision"));
        return;
      }
      if (action === "escalate-case") {
        openEscalateModal();
        return;
      }
      if (action === "task-claim") {
        await claimTask(actionNode.getAttribute("data-task-id"));
        return;
      }
      if (action === "task-mark-viewed") {
        await markTaskViewed(actionNode.getAttribute("data-task-id"));
        return;
      }
      if (action === "task-assign") {
        openAssignTaskModal(actionNode.getAttribute("data-task-id"));
        return;
      }
      if (action === "copy-text") {
        await copyText(actionNode.getAttribute("data-copy"));
        return;
      }
      if (action === "export-case") {
        await exportCase();
        return;
      }
      if (action === "export-task") {
        await exportTask(actionNode.getAttribute("data-task-id"));
        return;
      }
      if (action === "open-link") {
        const url = actionNode.getAttribute("data-url");
        if (url) {
          window.open(url, "_blank", "noopener");
        }
        return;
      }
      if (action === "close-modal") {
        closeModal();
        return;
      }
    } catch (error) {
      console.error(error);
      showToast("error", "Action failed", getErrorMessage(error));
      render();
    }
  }

  async function paginate(node) {
    const target = node.getAttribute("data-target");
    const page = Number(node.getAttribute("data-page") || 1);
    if (target === "cases") {
      state.workbench.caseFilters.pageNum = page;
      state.workbench.dirtyCasePage = true;
    } else {
      state.workbench.taskFilters.pageNum = page;
      state.workbench.dirtyTaskPage = true;
    }
    persistWorkbenchUiState();
    await loadCurrentRouteData(false);
    render();
  }

  async function claimTask(taskId) {
    if (!taskId) {
      return;
    }
    state.ui.busy = true;
    render();
    try {
      await apiPost(`/api/v1/admin/kyb/tasks/${taskId}/claim`, {});
      showToast("success", "Task claimed", "The task is now assigned to the current operator.");
      if (state.route.name === "kyb-case-detail") {
        await loadCaseDetail(state.caseDetail.id, true);
      } else {
        state.workbench.dirtyTaskPage = true;
        await loadCurrentRouteData(false);
      }
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function markTaskViewed(taskId) {
    if (!taskId) {
      return;
    }
    state.ui.busy = true;
    render();
    try {
      await apiPost(`/api/v1/admin/kyb/tasks/${taskId}/mark-viewed`, {});
      showToast("success", "Task updated", "The task was marked as viewed.");
      if (state.route.name === "kyb-case-detail") {
        await loadCaseDetail(state.caseDetail.id, true);
      } else {
        state.workbench.dirtyTaskPage = true;
        await loadCurrentRouteData(false);
      }
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function exportCase() {
    if (!state.caseDetail?.id) {
      return;
    }
    const data = await apiGet(`/api/v1/admin/kyb/cases/${state.caseDetail.id}/export`);
    await copyText(JSON.stringify(data, null, 2), "Snapshot copied", "The case export payload has been copied to clipboard.");
  }

  async function exportTask(taskId) {
    if (!taskId) {
      return;
    }
    const data = await apiGet(`/api/v1/admin/kyb/tasks/${taskId}/export`);
    await copyText(JSON.stringify(data, null, 2), "Snapshot copied", "The task export payload has been copied to clipboard.");
  }

  function openDecisionModal(decision) {
    const titles = {
      APPROVED: "Approve case",
      REJECTED: "Reject case",
      NEED_SUPPLEMENT: "Request documents"
    };
    state.ui.modal = {
      form: "decision-modal",
      title: titles[decision] || "Update case",
      description: "Provide an operator reason so the resulting admin action remains audit-ready.",
      submitLabel: "Submit",
      decision,
      fields: [
        {
          name: "reason",
          label: "Reason",
          type: "textarea",
          required: true
        }
      ]
    };
    render();
  }

  function openEscalateModal() {
    state.ui.modal = {
      form: "escalate-modal",
      title: "Escalate case",
      description: "Promote the case into manual review and optionally assign it immediately.",
      submitLabel: "Escalate",
      fields: [
        {
          name: "reason",
          label: "Reason",
          type: "textarea",
          required: true
        },
        {
          name: "assignedRole",
          label: "Assigned role",
          type: "select",
          options: buildRoleOptions()
        },
        {
          name: "assignedUserId",
          label: "Assigned user",
          type: "select",
          options: buildStaffSelectOptions()
        },
        {
          name: "dueAt",
          label: "Due at",
          type: "datetime-local",
          value: toDatetimeLocalInput(addHours(new Date(), 24))
        }
      ]
    };
    render();
  }

  function openAssignTaskModal(taskId) {
    state.ui.modal = {
      form: "assign-task-modal",
      title: "Assign review task",
      description: "Set role, specific owner, due time, and an audit reason.",
      submitLabel: "Assign",
      taskId: Number(taskId),
      fields: [
        {
          name: "assignedRole",
          label: "Assigned role",
          type: "select",
          options: buildRoleOptions()
        },
        {
          name: "assignedUserId",
          label: "Assigned user",
          type: "select",
          options: buildStaffSelectOptions()
        },
        {
          name: "dueAt",
          label: "Due at",
          type: "datetime-local",
          value: toDatetimeLocalInput(addHours(new Date(), 24))
        },
        {
          name: "reason",
          label: "Reason",
          type: "textarea",
          required: true
        }
      ]
    };
    render();
  }

  function openAccessRequestModal() {
    state.ui.modal = {
      form: "access-request-modal",
      title: "Request custody portal access",
      description: "Submit a request to the system administration team. Access is granted after role review and approval.",
      submitLabel: "Submit request",
      fields: [
        { name: "fullName", label: "Full name", type: "text", required: true },
        { name: "workEmail", label: "Work email", type: "email", required: true },
        { name: "team", label: "Team", type: "text", required: true },
        { name: "justification", label: "Access justification", type: "textarea", required: true }
      ]
    };
    render();
  }

  function closeModal() {
    state.ui.modal = null;
    render();
  }

  async function loginWithPassword(payload) {
    const response = await apiRequest("/v1/auth/login", {
      method: "POST",
      auth: false,
      body: payload,
      includeMeta: true
    });
    const authData = response.data || {};
    if (authData.mfaRequired) {
      return {
        kind: "mfa",
        mfaToken: authData.mfaToken || "",
        totp: !!authData.totp,
        passkey: !!authData.passkey
      };
    }
    return buildAuthenticatedState(authData, response.headers, null);
  }

  async function apiGet(path) {
    return apiRequest(path);
  }

  async function apiPost(path, body, auth) {
    return apiRequest(path, { method: "POST", body, auth });
  }

  async function verifyTotpChallenge(code) {
    const response = await apiRequest("/v1/auth/mfa/totp/verify", {
      method: "POST",
      auth: false,
      body: {
        mfaToken: state.mfa?.token || "",
        code
      },
      includeMeta: true
    });
    return buildAuthenticatedState(response.data || {}, response.headers, state.mfa);
  }

  async function verifyPendingPasskeyChallenge() {
    if (!state.mfa?.passkey) {
      throw new Error("No registered passkey is available for this account.");
    }
    if (!state.security.passkeySupported) {
      throw new Error("This browser does not support passkey verification.");
    }
    state.ui.busy = true;
    render();
    try {
      const options = await apiPost("/v1/auth/mfa/passkey/options", {
        mfaToken: state.mfa.token
      }, false);
      const credential = await runPasskeyAuthentication(options);
      const response = await apiRequest("/v1/auth/mfa/passkey/verify", {
        method: "POST",
        auth: false,
        body: {
          mfaToken: state.mfa.token,
          credential: JSON.stringify(credential)
        },
        includeMeta: true
      });
      const auth = buildAuthenticatedState(response.data || {}, response.headers, state.mfa);
      finalizeAuthenticatedSession(auth, state.mfa);
      showToast("success", "Passkey verified", "Admin session is now ready.");
      await loadCurrentRouteData(true);
    } catch (error) {
      if (handlePendingMfaError(error)) {
        return;
      }
      throw error;
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function refreshRecoveryCodes() {
    state.ui.busy = true;
    render();
    try {
      const recoveryCode = await apiPost("/v1/auth/mfa/settings/totp/recoveryCodes/refresh", {});
      state.security.recoveryCode = typeof recoveryCode === "string" ? recoveryCode : "";
      state.security.lastRecoveryRefreshAt = new Date().toISOString();
      showToast("success", "Recovery codes refreshed", "Store the new codes securely. Previous codes should be treated as replaced.");
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  async function registerPasskey() {
    if (!state.auth?.user?.email) {
      throw new Error("A work email is required before passkey registration can start.");
    }
    if (!state.security.passkeySupported) {
      throw new Error("This browser does not support passkey registration.");
    }
    state.ui.busy = true;
    render();
    try {
      const options = await apiPost("/v1/auth/mfa/settings/passkey/registration/options", {
        email: state.auth.user.email
      });
      const payload = await runPasskeyRegistration(options, state.auth.user.email);
      await apiPost("/v1/auth/mfa/settings/passkey/registration/complete", payload);
      state.security.passkeyConfigured = true;
      if (state.auth) {
        state.auth.mfa = {
          ...state.auth.mfa,
          passkey: true
        };
        persistAuthState(state.auth);
      }
      showToast("success", "Passkey registered", "This device can now be used as an optional second-factor challenge.");
    } finally {
      state.ui.busy = false;
      render();
    }
  }

  function buildAuthenticatedState(authData, headers, mfaState) {
    const headerToken = headers.get("Authorization") || headers.get("authorization");
    const token = authData.token || normalizeBearer(headerToken);
    const user = authData.user || authData;
    if (!token) {
      throw new Error("Authentication response did not include a token.");
    }
    return {
      token,
      refreshToken: authData.refreshToken || "",
      tokenTimeout: authData.tokenTimeout || null,
      refreshTokenTimeout: authData.refreshTokenTimeout || null,
      user: {
        id: user.id,
        username: user.username || user.email || "admin",
        email: user.email || "",
        roles: Array.isArray(user.roles) ? user.roles : []
      },
      mfa: {
        totp: mfaState?.totp !== false,
        passkey: !!mfaState?.passkey
      }
    };
  }

  function finalizeAuthenticatedSession(auth, mfaState) {
    state.auth = {
      ...auth,
      mfa: {
        totp: mfaState?.totp !== false,
        passkey: !!mfaState?.passkey
      }
    };
    persistAuthState(state.auth);
    clearMfaState();
    replaceHash("#/home");
    state.route = parseRoute(window.location.hash);
    state.home = { summary: null, taskQueue: null, customerStatusChart: null, servicePulseChart: null };
    state.caseDetail = null;
  }

  function handlePendingMfaError(error) {
    const text = String(getErrorMessage(error) || "").toLowerCase();
    if (text.includes("mfa token") || text.includes("temporary token") || text.includes("expired")) {
      clearMfaState();
      replaceHash("#/login");
      state.route = parseRoute(window.location.hash);
      showToast("error", "Security session expired", "Start sign-in again to continue your MFA setup or verification.");
      return true;
    }
    return false;
  }

  async function apiRequest(path, options) {
    const requestOptions = options || {};
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json"
    };
    if (requestOptions.auth !== false && state.auth?.token) {
      headers.Authorization = `Bearer ${state.auth.token}`;
    }
    const response = await fetch(ADMIN_BASE + path, {
      method: requestOptions.method || "GET",
      headers,
      body: requestOptions.body == null ? undefined : JSON.stringify(requestOptions.body)
    });
    const payload = await parseJson(response);
    const responseCode = payload && typeof payload === "object" ? payload.code : undefined;
    const responseData = payload && Object.prototype.hasOwnProperty.call(payload, "data") ? payload.data : payload;
    const success = response.ok && (responseCode == null || responseCode === 200 || responseCode === 0);
    if (!success) {
      if (response.status === 401 || response.status === 403) {
        clearAuthState();
      }
      throw new Error(extractApiError(payload, response.status));
    }
    if (requestOptions.includeMeta) {
      return { data: responseData, payload, headers: response.headers };
    }
    return responseData;
  }

  function parseRoute(hash) {
    const cleanHash = (hash || "").replace(/^#/, "");
    if (!cleanHash || cleanHash === "/") {
      return { name: "" };
    }
    const normalized = cleanHash.startsWith("/") ? cleanHash : `/${cleanHash}`;
    if (normalized === "/login") {
      return { name: "login" };
    }
    if (normalized === "/auth/mfa/setup") {
      return { name: "mfa-setup" };
    }
    if (normalized === "/auth/mfa/challenge") {
      return { name: "mfa-challenge" };
    }
    if (normalized === "/home") {
      return { name: "home" };
    }
    if (normalized === "/security") {
      return { name: "security" };
    }
    if (normalized === "/kyb") {
      return { name: "kyb-workbench" };
    }
    const caseMatch = normalized.match(/^\/kyb\/cases\/(\d+)$/);
    if (caseMatch) {
      return { name: "kyb-case-detail", caseId: caseMatch[1] };
    }
    return { name: "" };
  }

  function replaceHash(hash) {
    if (window.location.hash === hash) {
      return;
    }
    window.location.hash = hash;
  }

  function extractCaseId(target) {
    if (!target) {
      return "";
    }
    const match = String(target).match(/\/kyb\/cases\/(\d+)/);
    return match ? match[1] : "";
  }

  function persistAuthState(auth) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  }

  function loadAuthState() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed) {
        return null;
      }
      return {
        ...parsed,
        mfa: {
          totp: parsed.mfa?.totp !== false,
          passkey: !!parsed.mfa?.passkey
        }
      };
    } catch (error) {
      console.warn("Failed to parse auth state", error);
      return null;
    }
  }

  function persistMfaState(mfa) {
    localStorage.setItem(MFA_STORAGE_KEY, JSON.stringify(mfa));
  }

  function loadMfaState() {
    try {
      const raw = localStorage.getItem(MFA_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("Failed to parse pending MFA state", error);
      return null;
    }
  }

  function clearMfaState() {
    state.mfa = null;
    localStorage.removeItem(MFA_STORAGE_KEY);
  }

  function clearAuthState() {
    state.auth = null;
    clearMfaState();
    state.home = { summary: null, taskQueue: null, customerStatusChart: null, servicePulseChart: null };
    state.caseDetail = null;
    state.security = {
      passkeyConfigured: null,
      passkeySupported: typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials,
      recoveryCode: "",
      lastRecoveryRefreshAt: "",
      loading: false
    };
    state.ui.modal = null;
    state.ui.error = "";
    state.ui.userMenuOpen = false;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    replaceHash("#/login");
    render();
  }

  function loadWorkbenchUiState() {
    try {
      const raw = localStorage.getItem(UI_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        activeTab: parsed.activeTab || "cases",
        caseFilters: { ...DEFAULT_CASE_FILTERS, ...(parsed.caseFilters || {}) },
        taskFilters: { ...DEFAULT_TASK_FILTERS, ...(parsed.taskFilters || {}) },
        caseSummary: null,
        taskSummary: null,
        caseFilterOptions: null,
        taskFilterOptions: null,
        casePage: null,
        taskPage: null,
        filterOptionsLoaded: false,
        dirtyCasePage: false,
        dirtyTaskPage: false
      };
    } catch (error) {
      console.warn("Failed to parse workbench ui state", error);
      return {
        activeTab: "cases",
        caseFilters: { ...DEFAULT_CASE_FILTERS },
        taskFilters: { ...DEFAULT_TASK_FILTERS },
        caseSummary: null,
        taskSummary: null,
        caseFilterOptions: null,
        taskFilterOptions: null,
        casePage: null,
        taskPage: null,
        filterOptionsLoaded: false,
        dirtyCasePage: false,
        dirtyTaskPage: false
      };
    }
  }

  function persistWorkbenchUiState() {
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({
      activeTab: state.workbench.activeTab,
      caseFilters: state.workbench.caseFilters,
      taskFilters: state.workbench.taskFilters
    }));
  }

  function showToast(type, title, message) {
    state.ui.toast = { type, title, message };
    window.clearTimeout(showToast.timeoutId);
    showToast.timeoutId = window.setTimeout(() => {
      state.ui.toast = null;
      renderToast();
    }, 3200);
  }

  async function copyText(text, title, message) {
    if (!text) {
      showToast("error", "Nothing to copy", "The requested value is empty.");
      return;
    }
    await navigator.clipboard.writeText(text);
    showToast("success", title || "Copied", message || "Value copied to clipboard.");
  }

  function toQueryString(params) {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value == null || value === "") {
        return;
      }
      query.set(key, String(value));
    });
    const output = query.toString();
    return output ? `?${output}` : "";
  }

  function normalizeBlank(value) {
    const text = String(value || "").trim();
    return text || null;
  }

  function normalizeBearer(value) {
    if (!value) {
      return "";
    }
    return String(value).replace(/^Bearer\s+/i, "");
  }

  function getErrorMessage(error) {
    return error && error.message ? error.message : "Unknown error";
  }

  function extractApiError(payload, status) {
    if (payload && typeof payload === "object") {
      return payload.msg || payload.message || payload.error || `Request failed (${status})`;
    }
    return `Request failed (${status})`;
  }

  async function parseJson(response) {
    const text = await response.text();
    if (!text) {
      return {};
    }
    try {
      return JSON.parse(text);
    } catch (error) {
      return { message: text };
    }
  }

  function toDisplayValue(value) {
    if (value == null || value === "") {
      return "-";
    }
    return String(value);
  }

  function parseNullableNumber(value) {
    const text = normalizeBlank(value);
    if (!text) {
      return null;
    }
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function formatDateTime(value) {
    if (!value) {
      return "-";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }
    return datetimeFormatter.format(date);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
  }

  function getUserInitials() {
    const source = state.auth?.user?.username || state.auth?.user?.email || "OP";
    return source
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "OP";
  }

  function badgeTone(label) {
    const text = translateUiText(label || "").toLowerCase();
    if (text.includes("reject") || text.includes("block") || text.includes("danger") || text.includes("closed") || text.includes("failed") || text.includes("overdue")) {
      return "danger";
    }
    if (text.includes("supplement") || text.includes("warn") || text.includes("pending") || text.includes("near") || text.includes("review")) {
      return "warn";
    }
    if (text.includes("approve") || text.includes("active") || text.includes("verified") || text.includes("open") || text.includes("success")) {
      return "success";
    }
    if (text.includes("provider") || text.includes("info") || text.includes("launch") || text.includes("viewed")) {
      return "info";
    }
    return "neutral";
  }

  function boolText(value) {
    return value ? "Available" : "Blocked";
  }

  function buildRoleOptions() {
    const assignedRoles = state.workbench.caseFilterOptions?.assignedRoles || state.workbench.taskFilterOptions?.assignedRoles || [];
    if (assignedRoles.length) {
      return assignedRoles.map((item) => ({ value: item.code, label: item.label }));
    }
    return [
      { value: "OPERATIONS", label: "Operations" },
      { value: "COMPLIANCE", label: "Compliance" },
      { value: "SYSTEM_ADMIN", label: "System Admin" }
    ];
  }

  function buildStaffSelectOptions() {
    return state.staffOptions.map((item) => ({
      value: String(item.id),
      label: `${item.username || item.email || item.id}${item.role ? ` · ${item.role}` : ""}`
    }));
  }

  function legendColor(index) {
    const palette = ["#0ea5e9", "#14b8a6", "#f59e0b", "#ef4444"];
    return palette[index % palette.length];
  }

  function toDatetimeLocalInput(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      return "";
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  function addHours(date, hours) {
    const output = new Date(date.getTime());
    output.setHours(output.getHours() + hours);
    return output;
  }

  function syncDocumentTitle() {
    if (state.mfa) {
      document.title = state.route.name === "mfa-setup"
        ? "Set Up Two-Factor Authentication - Cregis Custody Admin Portal"
        : "Verify Sign-In - Cregis Custody Admin Portal";
      return;
    }
    if (!state.auth) {
      document.title = "Sign In - Cregis Custody Admin Portal";
      return;
    }
    if (state.route.name === "home") {
      document.title = "Operations Home - Cregis Custody Admin Portal";
      return;
    }
    if (state.route.name === "kyb-workbench") {
      document.title = "Onboarding - Cregis Custody Admin Portal";
      return;
    }
    if (state.route.name === "kyb-case-detail") {
      document.title = `${state.caseDetail?.reviewId || "KYB Review Detail"} - Cregis Custody Admin Portal`;
      return;
    }
    if (state.route.name === "security") {
      document.title = "Security - Cregis Custody Admin Portal";
      return;
    }
    document.title = "Cregis Custody Admin Portal";
  }

  function syncHomeCharts() {
    if (!state.auth || state.route.name !== "home" || !window.echarts) {
      disposeHomeCharts();
      return;
    }
    const customerContainer = document.getElementById("customerStatusChart");
    const serviceContainer = document.getElementById("servicePulseChart");
    if (!customerContainer || !serviceContainer) {
      disposeHomeCharts();
      return;
    }
    disposeHomeCharts();
    customerStatusChartInstance = window.echarts.init(customerContainer, null, { renderer: "svg" });
    servicePulseChartInstance = window.echarts.init(serviceContainer, null, { renderer: "svg" });
    customerStatusChartInstance.setOption(buildCustomerStatusChartOption(state.home.customerStatusChart));
    servicePulseChartInstance.setOption(buildServicePulseChartOption(state.home.servicePulseChart));
  }

  function disposeHomeCharts() {
    if (customerStatusChartInstance) {
      customerStatusChartInstance.dispose();
      customerStatusChartInstance = null;
    }
    if (servicePulseChartInstance) {
      servicePulseChartInstance.dispose();
      servicePulseChartInstance = null;
    }
  }

  function buildCustomerStatusChartOption(chart) {
    const series = Array.isArray(chart?.trendSeries) ? chart.trendSeries : [];
    const labels = series[0]?.points?.map((point) => point.label) || [];
    return {
      animation: false,
      color: ["#0b5cad", "#0f766e", "#b91c1c"],
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(15,23,42,0.96)",
        borderWidth: 0,
        textStyle: { color: "#fff" }
      },
      legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: "#64748b", fontSize: 11 }
      },
      grid: { left: 36, right: 12, top: 18, bottom: 42, containLabel: true },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: "#d7e3f3" } },
        axisLabel: { color: "#64748b", fontSize: 11 },
        axisTick: { show: false }
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#dbe7f6", type: "dashed" } },
        axisLine: { show: false },
        axisLabel: { color: "#64748b", fontSize: 11 },
        axisTick: { show: false }
      },
      series: series.map((entry) => ({
        name: translateUiText(entry.label),
        type: "line",
        smooth: true,
        symbol: "none",
        lineStyle: { width: 3 },
        data: (entry.points || []).map((point) => point.value)
      }))
    };
  }

  function buildServicePulseChartOption(chart) {
    const series = Array.isArray(chart?.trendSeries) ? chart.trendSeries : [];
    const labels = series[0]?.points?.map((point) => point.label) || [];
    return {
      animation: false,
      color: ["#b45309", "#0b5cad", "#b91c1c"],
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(15,23,42,0.96)",
        borderWidth: 0,
        textStyle: { color: "#fff" }
      },
      legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: "#64748b", fontSize: 11 }
      },
      grid: { left: 36, right: 12, top: 18, bottom: 42, containLabel: true },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#d7e3f3" } },
        axisLabel: { color: "#64748b", fontSize: 11 },
        axisTick: { show: false }
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#dbe7f6", type: "dashed" } },
        axisLine: { show: false },
        axisLabel: { color: "#64748b", fontSize: 11 },
        axisTick: { show: false }
      },
      series: series.map((entry, index) => ({
        name: translateUiText(entry.label),
        type: index === 0 ? "bar" : "line",
        smooth: index !== 0,
        symbol: index === 0 ? undefined : "none",
        barWidth: index === 0 ? 18 : undefined,
        itemStyle: index === 0 ? { borderRadius: [6, 6, 0, 0] } : undefined,
        lineStyle: index === 0 ? undefined : { width: 3 },
        data: (entry.points || []).map((point) => point.value)
      }))
    };
  }

  function brandMarkIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 3l7 4v5c0 4.5-3 7.75-7 9-4-1.25-7-4.5-7-9V7l7-4z"></path>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9.5 12.5l1.8 1.8L15 10.6"></path>
      </svg>
    `;
  }

  function sidebarBrandIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path>
      </svg>
    `;
  }

  function operationalCoordinationIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 7h16M4 12h16M4 17h10"></path>
      </svg>
    `;
  }

  function riskComplianceControlIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"></path>
      </svg>
    `;
  }

  function auditAssuranceIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 8v4l3 3"></path>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M21 12a9 9 0 11-9-9 9 9 0 019 9z"></path>
      </svg>
    `;
  }

  function isAccessDeniedError(message) {
    const text = String(message || "").toLowerCase();
    return text.includes("no authorized role")
      || text.includes("does not currently have access")
      || text.includes("not currently have access")
      || text.includes("permission")
      || text.includes("forbidden");
  }

  function pageTitleIcon() {
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2"></path>
      </svg>
    `;
  }

  function navIcon(type) {
    if (type === "onboarding") {
      return `
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2"></path>
        </svg>
      `;
    }
    return `
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M3 12h18M12 3v18"></path>
      </svg>
    `;
  }

  function passkeyIcon() {
    return `
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"></path>
      </svg>
    `;
  }

  function renderPrototypeSummaryCard(tone, label, value, signal, stats) {
    return `
      <article class="summary-card ${escapeAttribute(tone)}">
        <div class="summary-label">${escapeHtml(label)}</div>
        <div class="summary-main">
          <div class="summary-value">${escapeHtml(value == null ? 0 : value)}</div>
          <span class="summary-signal">${escapeHtml(signal || "-")}</span>
        </div>
        <div class="summary-stats">
          ${(stats || []).map(([statLabel, statValue]) => `
            <div class="summary-stat">
              <div class="summary-stat-label">${escapeHtml(statLabel)}</div>
              <div class="summary-stat-value">${escapeHtml(statValue == null ? 0 : statValue)}</div>
            </div>
          `).join("")}
        </div>
      </article>
    `;
  }

  function formatQueueTime(value) {
    if (!value) {
      return "-";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }
    const month = date.toLocaleString("en-US", { month: "short" });
    const day = date.getDate();
    const hour = String(date.getHours()).padStart(2, "0");
    const minute = String(date.getMinutes()).padStart(2, "0");
    return `${month} ${day} · ${hour}:${minute}`;
  }

  function formatTaskType(taskType) {
    const text = formatEnumLabel(taskType);
    return text === "-" ? "Task" : text;
  }

  function formatRecoveryCodes(value) {
    if (!value) {
      return "-";
    }
    return String(value).split(",").join("\n");
  }

  function formatEnumLabel(value) {
    if (!value) {
      return "-";
    }
    const translated = translateUiText(value);
    if (translated !== String(value)) {
      return translated;
    }
    return String(value)
      .toLowerCase()
      .split("_")
      .map((part) => part ? part.charAt(0).toUpperCase() + part.slice(1) : "")
      .join(" ");
  }

  function badgeClass(value) {
    const text = translateUiText(value || "").toLowerCase();
    if (text.includes("supplement")) {
      return "supplements";
    }
    if (text.includes("decision")) {
      return "decision";
    }
    if (text.includes("review")) {
      return "review";
    }
    if (text.includes("high")) {
      return "high";
    }
    if (text.includes("medium") || text.includes("normal")) {
      return "medium";
    }
    if (text.includes("low")) {
      return "low";
    }
    return "pending";
  }

  function slaBadgeClass(value) {
    const text = translateUiText(value || "").toLowerCase();
    if (text.includes("over")) {
      return "danger";
    }
    if (text.includes("near")) {
      return "warning";
    }
    return "ok";
  }

  function resolvePrimaryRoleLabel(roles) {
    const role = Array.isArray(roles) && roles.length ? roles[0] : "OPERATIONS";
    return formatEnumLabel(role);
  }

  async function runPasskeyRegistration(options, email) {
    if (!window.PublicKeyCredential || !navigator.credentials?.create) {
      throw new Error("Passkey registration is not supported by this browser.");
    }
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: base64UrlToBuffer(options.challenge),
        rp: {
          id: options.rpId,
          name: options.rpName
        },
        user: {
          id: base64UrlToBuffer(options.userId),
          name: options.userName || email,
          displayName: options.userDisplayName || email
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        timeout: Number(options.timeout || 60000),
        authenticatorSelection: options.authenticatorAttachment ? {
          authenticatorAttachment: options.authenticatorAttachment,
          residentKey: "preferred",
          userVerification: "preferred"
        } : undefined,
        attestation: "none"
      }
    });
    const response = credential?.response;
    if (!response) {
      throw new Error("Passkey registration did not return a browser credential response.");
    }
    return {
      credentialId: credential.id,
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      deviceName: navigator.userAgentData?.platform || navigator.platform || "Current device"
    };
  }

  async function runPasskeyAuthentication(options) {
    if (!window.PublicKeyCredential || !navigator.credentials?.get) {
      throw new Error("Passkey verification is not supported by this browser.");
    }
    const allowCredentials = Array.isArray(options.allowCredentials)
      ? options.allowCredentials
        .filter(Boolean)
        .map((credentialId) => ({
          type: "public-key",
          id: base64UrlToBuffer(credentialId)
        }))
      : [];
    const credential = await navigator.credentials.get({
      publicKey: {
        challenge: base64UrlToBuffer(options.challenge),
        rpId: options.rpId,
        timeout: Number(options.timeout || 60000),
        allowCredentials,
        userVerification: "preferred"
      }
    });
    const response = credential?.response;
    if (!response) {
      throw new Error("Passkey verification did not return a browser credential response.");
    }
    return {
      credentialId: credential.id,
      clientDataJSON: bufferToBase64Url(response.clientDataJSON)
    };
  }

  function base64UrlToBuffer(value) {
    const base64 = String(value || "")
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(String(value || "").length / 4) * 4, "=");
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  function bufferToBase64Url(value) {
    const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer || value);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function translateUiText(value) {
    if (value == null || value === "") {
      return value == null ? "" : value;
    }
    const raw = String(value);
    const trimmed = raw.trim();
    if (!trimmed) {
      return raw;
    }
    if (Object.prototype.hasOwnProperty.call(UI_TEXT_MAP, trimmed)) {
      return UI_TEXT_MAP[trimmed];
    }
    let output = raw;
    UI_TEXT_REPLACEMENTS.forEach(([source, target]) => {
      output = output.split(source).join(target);
    });
    return output;
  }
})();
