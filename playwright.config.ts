import { defineConfig } from "@playwright/test";

const backendPort = Number(process.env.E2E_ADMIN_BACKEND_PORT || 20033);
const frontendPort = Number(process.env.E2E_ADMIN_FRONTEND_PORT || 8776);
const frontendListenHost = process.env.E2E_ADMIN_FRONTEND_HOST || "127.0.0.1";
const frontendBrowserHost = process.env.E2E_ADMIN_BROWSER_HOST || frontendListenHost;
const baseURL = process.env.E2E_ADMIN_BASE_URL || `http://${frontendBrowserHost}:${frontendPort}`;
const disableWebServer = process.env.PLAYWRIGHT_DISABLE_WEBSERVER === "true";
const adminEmail = process.env.E2E_ADMIN_EMAIL || "ops.e2e@cregis.com";
const adminUsername = process.env.E2E_ADMIN_USERNAME || "ops-e2e";
const adminPassword = process.env.E2E_ADMIN_PASSWORD || "Password123";
const adminRole = process.env.E2E_ADMIN_ROLE || "ADMIN";
process.env.E2E_ADMIN_EMAIL = adminEmail;
process.env.E2E_ADMIN_USERNAME = adminUsername;

function shouldResetBootstrapMfa(email: string): boolean {
  if (process.env.E2E_ADMIN_RESET_MFA) {
    return process.env.E2E_ADMIN_RESET_MFA === "true";
  }
  const [localPart, domain] = email.toLowerCase().split("@");
  return domain === "cregis.com"
    && (
      localPart === "ops.e2e"
      || localPart.startsWith("ops.")
      || localPart.startsWith("ops-")
      || localPart.includes(".e2e")
      || localPart.includes(".qa")
      || localPart.includes(".ver")
    );
}

const bootstrapArgs = process.env.E2E_ADMIN_BOOTSTRAP_ARGS || [
  `--server.port=${backendPort}`,
  "--admin.bootstrap-operator.enabled=true",
  `--admin.bootstrap-operator.email=${adminEmail}`,
  `--admin.bootstrap-operator.username=${adminUsername}`,
  `--admin.bootstrap-operator.password=${adminPassword}`,
  `--admin.bootstrap-operator.role=${adminRole}`,
  `--admin.bootstrap-operator.reset-mfa=${shouldResetBootstrapMfa(adminEmail)}`,
  "--admin.bootstrap-kyb.enabled=true",
  `--admin.bootstrap-kyb.operator-email=${adminEmail}`
].join(" ");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 240_000,
  expect: {
    timeout: 10_000
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    viewport: { width: 1440, height: 960 },
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome"
  },
  webServer: disableWebServer
    ? undefined
    : [
        {
          command: `mvn -q -DskipTests spring-boot:run -Dspring-boot.run.arguments="${bootstrapArgs}"`,
          cwd: "../../custody-admin",
          url: `http://127.0.0.1:${backendPort}/admin/internal/bootstrap/admin-ready`,
          reuseExistingServer: false,
          timeout: 180_000
        },
        {
          command: `VITE_ADMIN_BACKEND=http://127.0.0.1:${backendPort} VITE_PORT=${frontendPort} npm run dev -- --host ${frontendListenHost}`,
          cwd: ".",
          url: baseURL,
          reuseExistingServer: false,
          timeout: 120_000
        }
      ]
});
