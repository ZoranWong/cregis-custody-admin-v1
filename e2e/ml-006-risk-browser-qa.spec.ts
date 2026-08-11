import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("ML-006 browser QA walk covers risk pages without runtime errors", async ({ page }, testInfo) => {
  test.setTimeout(360_000);
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const notFoundResponses: string[] = [];
  const visited: Array<{ path: string; url: string; screenshot: string; markers: Record<string, boolean>; firstTicketHref?: string | null }> = [];

  await page.route("https://fonts.googleapis.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "text/css",
    body: "",
  }));
  await page.route("https://fonts.gstatic.com/**", (route) => route.fulfill({
    status: 204,
    body: "",
  }));

  page.on("console", (message) => {
    if (message.type() === "error") {
      const location = message.location();
      if (location.url.endsWith("/favicon.ico")) {
        return;
      }
      if (location.url.startsWith("https://fonts.googleapis.com/") && message.text().includes("Failed to load resource")) {
        return;
      }
      if (location.url.startsWith("https://fonts.gstatic.com/") && message.text().includes("Failed to load resource")) {
        return;
      }
      consoleErrors.push(`${message.text()} @ ${location.url}:${location.lineNumber}:${location.columnNumber}`);
    }
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() === 404) {
      notFoundResponses.push(response.url());
    }
  });

  await loginToOperations(page);
  await expect(page).toHaveURL(/\/home$/);
  await page.screenshot({ path: testInfo.outputPath("00-home.png") });

  await page.goto("/risk", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Risk Queue" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /Disposition Queue/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Approval Queue/ })).toBeVisible();
  const riskScreenshot = testInfo.outputPath("risk.png");
  await page.screenshot({ path: riskScreenshot });
  visited.push({
    path: "/risk",
    url: page.url(),
    screenshot: riskScreenshot,
    markers: { "Disposition Queue": true, "Approval Queue": true },
    firstTicketHref: await page.locator("a[href^='/risk/cases/']").first().getAttribute("href").catch(() => null),
  });

  await page.goto("/risk/outbox", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Risk Outbox" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Risk outbox filters")).toBeVisible();
  const outboxScreenshot = testInfo.outputPath("risk-outbox.png");
  await page.screenshot({ path: outboxScreenshot });
  visited.push({ path: "/risk/outbox", url: page.url(), screenshot: outboxScreenshot, markers: { "Risk outbox filters": true } });

  await page.goto("/risk/strategy/rules", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Rule Governance" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /Rule Library/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Review Tickets/ })).toBeVisible();
  const rulesScreenshot = testInfo.outputPath("risk-strategy-rules.png");
  await page.screenshot({ path: rulesScreenshot });
  visited.push({ path: "/risk/strategy/rules", url: page.url(), screenshot: rulesScreenshot, markers: { "Rule Library": true, "Review Tickets": true } });

  await page.goto("/risk/strategy/reviews", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Rule Governance" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /Review Tickets/ })).toBeVisible();
  const reviewsScreenshot = testInfo.outputPath("risk-strategy-reviews.png");
  await page.screenshot({ path: reviewsScreenshot });
  visited.push({ path: "/risk/strategy/reviews", url: page.url(), screenshot: reviewsScreenshot, markers: { "Review Tickets": true } });

  await page.goto("/risk/strategy/effectiveness", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Effectiveness Analysis" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".metric-card")).toBeVisible();
  await expect(page.getByRole("button", { name: "False Positive Analysis" })).toBeVisible();
  const effectivenessScreenshot = testInfo.outputPath("risk-strategy-effectiveness.png");
  await page.screenshot({ path: effectivenessScreenshot });
  visited.push({ path: "/risk/strategy/effectiveness", url: page.url(), screenshot: effectivenessScreenshot, markers: { "metric-card": true } });

  await page.goto("/risk/strategy/appetite", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Risk Profile & Appetite" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /Risk Profile/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Risk Appetite Config/ })).toBeVisible();
  const appetiteScreenshot = testInfo.outputPath("risk-strategy-appetite.png");
  await page.screenshot({ path: appetiteScreenshot });
  visited.push({ path: "/risk/strategy/appetite", url: page.url(), screenshot: appetiteScreenshot, markers: { "Risk Profile": true, "Risk Appetite Config": true } });

  const firstTicketHref = visited.find((item) => item.path === "/risk")?.firstTicketHref;
  if (firstTicketHref) {
    await page.goto(firstTicketHref);
    await expect(page.getByRole("heading", { name: /RC-\d+/ })).toBeVisible({ timeout: 30_000 });
    await expect.soft(page.getByText("Ticket Shell")).toBeVisible();
    await expect.soft(page.getByText("Risk Case Extension")).toBeVisible();
    const screenshot = testInfo.outputPath("risk-case-detail.png");
    await page.screenshot({ path: screenshot });
    visited.push({
      path: firstTicketHref,
      url: page.url(),
      screenshot,
      markers: { "Ticket Shell": true, "Risk Case Extension": true },
    });
  }

  await page.goto("/risk/strategy/effectiveness", { waitUntil: "domcontentloaded" });
  await page.locator(".metric-card").click();
  await expect.soft(page.getByText("Threshold Tuning")).toBeVisible({ timeout: 10_000 });
  await expect.soft(page.getByText("Frequency Threshold")).toBeVisible();
  await expect.soft(page.getByText("Score Threshold")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("effectiveness-tuning.png") });

  await page.goto("/risk/strategy/appetite", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Risk Profile/ }).click();
  await expect(page.getByLabel("Risk profile filters")).toBeVisible({ timeout: 10_000 });
  const profileRows = page.locator(".data-table--interactive tbody tr");
  if (await profileRows.first().isVisible().catch(() => false)) {
    await profileRows.first().click();
    await expect.soft(page.getByText("Event Timeline")).toBeVisible({ timeout: 10_000 });
    await expect.soft(page.getByText("Score Trend")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("profile-detail.png") });
  } else {
    await expect.soft(page.locator(".state-block")).toContainText(/No merchant risk profiles found|Loading risk profiles|Risk profile and appetite unavailable/i, {
      timeout: 10_000,
    });
  }

  await page.getByRole("button", { name: /Risk Appetite Config/ }).click();
  await expect.soft(page.getByText("Appetite status")).toBeVisible({ timeout: 10_000 });
  await expect.soft(page.getByText("Current Active Version")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("profile-appetite-config.png") });

  const report = { visited, consoleErrors, pageErrors, notFoundResponses };
  await testInfo.attach("ml006-browser-qa-report", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  console.log(`ML006_BROWSER_QA_REPORT ${JSON.stringify(report)}`);
  expect(consoleErrors, "browser console errors").toEqual([]);
  expect(pageErrors, "page runtime errors").toEqual([]);
});
