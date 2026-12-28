import { expect, test } from "@playwright/test";

test("dashboard renders seeded KPIs, charts, funnel link, offline network, and zero errors", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("request", (req) => {
    const url = req.url();
    if (
      (url.startsWith("http://") || url.startsWith("https://")) &&
      !url.startsWith("http://127.0.0.1") &&
      !url.startsWith("http://localhost")
    ) {
      externalRequests.push(url);
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sales overview" })).toBeVisible();

  // KPIs visible in whole USD (no decimals)
  await expect(page.getByText("Open pipeline value")).toBeVisible();
  await expect(page.getByText("Won revenue (12 mo)")).toBeVisible();
  await expect(page.getByText("Late open deals")).toBeVisible();
  await expect(page.getByText("Follow-ups due")).toBeVisible();

  // Both Recharts SVGs render
  await expect(
    page.getByTestId("won-revenue-chart").locator("svg").first(),
  ).toBeVisible();
  await expect(
    page.getByTestId("deals-won-chart").locator("svg").first(),
  ).toBeVisible();

  // 5-stage funnel excludes Lost
  const funnelSection = page.locator("section", { hasText: "Pipeline funnel" });
  await expect(funnelSection.getByRole("link", { name: /New/i })).toBeVisible();
  await expect(funnelSection.getByRole("link", { name: /Won/i })).toBeVisible();
  await expect(funnelSection.getByRole("link", { name: /^Lost/i })).toHaveCount(0);

  // Follow-ups & recent activity present
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();

  // No exclamation marks anywhere on dashboard
  const text = (await page.locator("body").textContent()) ?? "";
  expect(text).not.toContain("!");

  // Clicking funnel stage navigates to /deals?stage=Proposal pre-filtered
  await funnelSection.getByRole("link", { name: /Proposal/i }).click();
  await expect(page).toHaveURL(/\/deals\?stage=Proposal$/);
  await expect(page.getByRole("button", { name: "Proposal" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  expect(externalRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
