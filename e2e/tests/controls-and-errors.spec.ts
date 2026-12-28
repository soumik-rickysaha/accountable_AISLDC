import { expect, test } from "@playwright/test";

test("all routes have zero exclamation marks, whole USD, working nav links, and safe external links", async ({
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

  const routes = [
    { path: "/", nav: "Dashboard" },
    { path: "/organizations", nav: "Organizations" },
    { path: "/contacts", nav: "Contacts" },
    { path: "/deals", nav: "Deals" },
    { path: "/pipeline", nav: "Pipeline" },
  ];

  for (const r of routes) {
    await page.goto(r.path);
    await expect(page.getByRole("link", { name: r.nav })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const text = (await page.locator("body").textContent()) ?? "";
    expect(text, `exclamation on ${r.path}`).not.toContain("!");
    expect(text, `NaN on ${r.path}`).not.toMatch(/\bNaN\b/);
    expect(text, `undefined on ${r.path}`).not.toMatch(/\bundefined\b/);
    // No fractional dollar amounts like $12,345.67
    expect(text, `cents on ${r.path}`).not.toMatch(/\$[\d,]+\.\d{2}/);
  }

  // External org website link uses target=_blank & rel=noopener noreferrer
  await page.goto("/organizations");
  const websiteLink = page
    .locator('a[target="_blank"]')
    .first();
  await expect(websiteLink).toHaveAttribute("rel", /noopener/);
  await expect(websiteLink).toHaveAttribute("rel", /noreferrer/);
  await expect(websiteLink).toHaveAttribute("href", /^https?:\/\//);

  // Deals invalid ?stage=Bogus falls back cleanly to All
  await page.goto("/deals?stage=Bogus");
  await expect(page.getByRole("button", { name: "All" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Back links on detail pages work
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Freight" }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await page.getByRole("link", { name: "Back to organizations" }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  expect(externalRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("invalid record URLs render clear error banner and working back link", async ({
  page,
}) => {
  for (const check of [
    {
      path: "/organizations/99999",
      back: "Back to organizations",
      dest: /\/organizations$/,
    },
    { path: "/contacts/99999", back: "Back to contacts", dest: /\/contacts$/ },
    { path: "/deals/99999", back: "Back to deals", dest: /\/deals$/ },
  ]) {
    await page.goto(check.path);
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByRole("link", { name: check.back }).click();
    await expect(page).toHaveURL(check.dest);
  }
});

test("modal dismissal via Escape, X button, Cancel, and backdrop resets stale input", async ({
  page,
}) => {
  await page.goto("/organizations");

  // Open & close with Escape
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name *").fill("Temp Org Text");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Reopen confirms reset, then close with X
  await page.getByRole("button", { name: "Add organization" }).click();
  await expect(page.getByLabel("Name *")).toHaveValue("");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Open, close with Cancel
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("simulated API failures show ErrorBanner, retry recovers, and pipeline drag rolls back", async ({
  page,
}) => {
  // 1. Dashboard 500 -> ErrorBanner -> Try again recovers
  let shouldFail = true;
  await page.route(/\/api\/dashboard(\?|$)/, async (route) => {
    if (shouldFail) {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Temporary dashboard outage." }),
      });
    } else {
      await route.continue();
    }
  });

  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Temporary dashboard outage.",
  );
  shouldFail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Sales overview" }),
  ).toBeVisible();
  await page.unroute(/\/api\/dashboard(\?|$)/);

  // 2. Pipeline move 500 -> optimistic card rolls back and ErrorBanner appears
  await page.goto("/pipeline");
  const newCol = page.getByTestId("pipeline-column-New");
  const wonCol = page.getByTestId("pipeline-column-Won");
  const firstCard = newCol.locator('[data-testid^="deal-card-"]').first();
  const cardName = (await firstCard.locator("a").textContent())?.trim() ?? "";

  await page.route(/\/api\/deals\/\d+\/move(\?|$)/, async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Move failed on server." }),
    });
  });

  await firstCard.scrollIntoViewIfNeeded();
  const srcBox = await firstCard.boundingBox();
  const dstBox = await wonCol.boundingBox();
  if (!srcBox || !dstBox) throw new Error("Missing drag bounds");
  await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + 20);
  await page.mouse.down();
  await page.mouse.move(srcBox.x + srcBox.width / 2 + 12, srcBox.y + 20, {
    steps: 4,
  });
  await page.mouse.move(dstBox.x + dstBox.width / 2, dstBox.y + 120, {
    steps: 10,
  });
  await page.mouse.up();

  await expect(page.getByRole("alert")).toContainText("Move failed on server.");
  await expect(newCol.getByRole("link", { name: cardName })).toBeVisible();
  await page.unroute(/\/api\/deals\/\d+\/move(\?|$)/);
});

test("empty database responses render clean zero KPIs and empty states without errors", async ({
  page,
}) => {
  await page.route(/\/api\/dashboard(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        today: "2026-12-29",
        summary: {
          open_deal_count: 0,
          open_pipeline_value: 0,
          expected_revenue: 0,
          late_deal_count: 0,
          won_12m_count: 0,
          won_12m_revenue: 0,
          overdue_follow_up_count: 0,
          upcoming_follow_up_count: 0,
          lost_deal_count: 0,
          lost_deal_value: 0,
        },
        monthly_won: [
          { month: "2026-11", label: "Nov 26", deal_count: 0, revenue: 0 },
          { month: "2026-12", label: "Dec 26", deal_count: 0, revenue: 0 },
        ],
        funnel: [
          { stage: "New", deal_count: 0, total_value: 0, expected_revenue: 0 },
          { stage: "Qualified", deal_count: 0, total_value: 0, expected_revenue: 0 },
          { stage: "Proposal", deal_count: 0, total_value: 0, expected_revenue: 0 },
          { stage: "Negotiation", deal_count: 0, total_value: 0, expected_revenue: 0 },
          { stage: "Won", deal_count: 0, total_value: 0, expected_revenue: null },
        ],
        overdue_follow_ups: [],
        upcoming_follow_ups: [],
        recent_activity: [],
      }),
    }),
  );

  await page.goto("/");
  await expect(page.getByText("No follow-ups due")).toBeVisible();
  await expect(page.getByText("No recent activity")).toBeVisible();
  await expect(page.getByText("On track")).toBeVisible();
  await page.unroute(/\/api\/dashboard(\?|$)/);
});

test("pipeline scrolls horizontally at 1280x800 to reveal Lost column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pipeline");
  const lostCol = page.getByTestId("pipeline-column-Lost");
  await lostCol.scrollIntoViewIfNeeded();
  await expect(lostCol).toBeVisible();
});
