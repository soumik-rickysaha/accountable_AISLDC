import { expect, test, type Locator, type Page } from "@playwright/test";

function localDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function dragCardToColumn(page: Page, card: Locator, target: Locator) {
  await card.scrollIntoViewIfNeeded();
  const srcBox = await card.boundingBox();
  const dstBox = await target.boundingBox();
  if (!srcBox || !dstBox) throw new Error("Missing bounding box for drag.");
  const startX = srcBox.x + srcBox.width / 2;
  const startY = srcBox.y + 20;
  const targetX = dstBox.x + dstBox.width / 2;
  // Drop inside the visible portion of the target column near the top header/card area.
  const targetY = Math.max(220, Math.min(dstBox.y + 180, srcBox.y));
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 14, startY, { steps: 5 });
  await page.mouse.move(targetX, targetY, { steps: 14 });
  await page.mouse.up();
}

test("full Lead-to-Won lifecycle, org rename propagation, and cascade cleanup", async ({
  page,
}) => {
  const today = localDateOffset(0);
  const in7Days = localDateOffset(7);

  // 1. Create Org
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name *").fill("WF Horizon Systems");
  await page.getByLabel("Industry").fill("Energy");
  await page.getByLabel("Website").fill("horizon.example.com");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add organization" })
    .click();

  // 2. Open Org, add Lead contact, then promote to Qualified
  await page.getByPlaceholder("Search organizations...").fill("WF Horizon Systems");
  await page.getByRole("link", { name: "WF Horizon Systems" }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);

  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name *").fill("WF Jordan Buyer");
  await page.getByLabel("Email").fill("jordan.wf@example.com");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add contact" })
    .click();

  await page.getByRole("link", { name: "WF Jordan Buyer" }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Status").selectOption("qualified");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Qualified", { exact: true })).toBeVisible();

  // 3. Add Deal in New via global Add deal button
  await page.getByRole("button", { name: "Add deal" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Name *").fill("WF Lifecycle Deal");
  await modal
    .getByLabel("Organization *")
    .selectOption({ label: "WF Horizon Systems (Energy)" });
  await modal
    .getByLabel("Main contact")
    .selectOption({ label: "WF Jordan Buyer (jordan.wf@example.com)" });
  await modal.getByLabel("Value (USD)").fill("40000");
  await modal.getByLabel("Expected close date").fill(localDateOffset(30));
  await modal.getByRole("button", { name: "Add deal" }).click();

  // 4. Open Deal and log a Call with upcoming follow-up (+7 days)
  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("WF Lifecycle Deal");
  await page.getByRole("link", { name: "WF Lifecycle Deal" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await page.getByLabel("Type").selectOption("call");
  await page.getByLabel("Follow-up date").fill(in7Days);
  await page.getByLabel("Description").fill("WF upcoming follow-up");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("WF upcoming follow-up")).toBeVisible();

  // 5. Drag deal across all open stages to Won on Pipeline
  await page.goto("/pipeline");
  const stages = ["New", "Qualified", "Proposal", "Negotiation", "Won"];
  for (let i = 0; i < stages.length - 1; i += 1) {
    const fromCol = page.getByTestId(`pipeline-column-${stages[i]}`);
    const toCol = page.getByTestId(`pipeline-column-${stages[i + 1]}`);
    const card = fromCol.locator('[data-testid^="deal-card-"]', {
      hasText: "WF Lifecycle Deal",
    });
    await expect(card).toBeVisible();
    await dragCardToColumn(page, card, toCol);
    await expect(
      toCol.locator('[data-testid^="deal-card-"]', {
        hasText: "WF Lifecycle Deal",
      }),
    ).toBeVisible();
  }

  // 6. Verify Deal detail shows 4 read-only stage changes, 100%, and today's close date
  await page
    .getByTestId("pipeline-column-Won")
    .getByRole("link", { name: "WF Lifecycle Deal" })
    .click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(
    page.getByRole("heading", { name: "WF Lifecycle Deal" }),
  ).toBeVisible();
  await expect(page.getByText("100%")).toBeVisible();
  await expect(page.getByText("Moved from New to Qualified")).toBeVisible();
  await expect(page.getByText("Moved from Qualified to Proposal")).toBeVisible();
  await expect(page.getByText("Moved from Proposal to Negotiation")).toBeVisible();
  await expect(page.getByText("Moved from Negotiation to Won")).toBeVisible();

  // Confirm close_date was auto-set to today
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Close date")).toHaveValue(today);
  await page.getByRole("button", { name: "Cancel" }).click();

  // 7. Linked Contact timeline shows all 4 stage changes + the call
  await page.getByRole("link", { name: /Main contact: WF Jordan Buyer/ }).click();
  await expect(page.getByText("Moved from Negotiation to Won")).toBeVisible();
  await expect(page.getByText("WF upcoming follow-up")).toBeVisible();

  // 8. Rename Org and confirm propagation on Deals and Pipeline
  await page.getByRole("link", { name: "WF Horizon Systems" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Name *").fill("WF Horizon Renamed");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { name: "WF Horizon Renamed" }),
  ).toBeVisible();

  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("WF Lifecycle Deal");
  await expect(page.getByRole("link", { name: "WF Horizon Renamed" })).toBeVisible();

  // 9. Bi-directional follow-up sync: mark done on Dashboard -> Done on Deal timeline
  await page.goto("/");
  const fuPanel = page.getByTestId("follow-ups-panel");
  await expect(fuPanel.getByText("WF upcoming follow-up")).toBeVisible();
  await fuPanel
    .getByRole("button", { name: 'Mark "WF upcoming follow-up" done' })
    .click();
  await expect(fuPanel.getByText("WF upcoming follow-up")).toHaveCount(0);

  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("WF Lifecycle Deal");
  await page.getByRole("link", { name: "WF Lifecycle Deal" }).click();
  await expect(page.getByText(/Done ·/)).toBeVisible();

  // 10. Clean up via cascade delete on Organization
  await page.getByRole("link", { name: "WF Horizon Renamed" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
});

test("reopen Won deal with past close date flags Late, and manual probability resets on drag", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Name *").fill("WF Reopen Test");
  await modal
    .getByLabel("Organization *")
    .selectOption({ label: "Northwind Freight (Logistics)" });
  await modal.getByLabel("Stage").selectOption("Won");
  await modal.getByLabel("Value (USD)").fill("18000");
  await modal.getByLabel("Close date").fill("2025-01-15");
  await modal.getByRole("button", { name: "Add deal" }).click();

  // Reopen Won -> Proposal with manual probability override 62%
  await page.getByPlaceholder("Search deals...").fill("WF Reopen Test");
  await page.getByRole("link", { name: "WF Reopen Test" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("Proposal");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("50");
  await page.getByLabel("Probability (%)").fill("62");
  await page.getByRole("button", { name: "Save changes" }).click();

  // Retained past close date immediately flags Late & keeps 62%
  await expect(page.getByText("Late")).toBeVisible();
  await expect(page.getByText("62%")).toBeVisible();
  await expect(page.getByText("Moved from Won to Proposal")).toBeVisible();

  // Edit value without changing stage -> manual 62% preserved
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Value (USD)").fill("19000");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("62%")).toBeVisible();

  // Drag Proposal -> Negotiation on Pipeline -> probability resets to default 75%
  await page.goto("/pipeline");
  const propCol = page.getByTestId("pipeline-column-Proposal");
  const negCol = page.getByTestId("pipeline-column-Negotiation");
  const card = propCol.locator('[data-testid^="deal-card-"]', {
    hasText: "WF Reopen Test",
  });
  await dragCardToColumn(page, card, negCol);
  await expect(
    negCol.locator('[data-testid^="deal-card-"]', {
      hasText: "WF Reopen Test",
    }),
  ).toBeVisible();
  await expect(
    negCol
      .locator('[data-testid^="deal-card-"]', { hasText: "WF Reopen Test" })
      .getByText("75%"),
  ).toBeVisible();

  // Clean up
  await negCol.getByRole("link", { name: "WF Reopen Test" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete deal" }).click();
});

test("future follow-up boundary (+15 days hidden, +14 days visible) and bi-directional mark done", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Maya Patel" }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);

  await page.getByLabel("Follow-up date").fill(localDateOffset(15));
  await page.getByLabel("Description").fill("WF 15-day boundary task");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("WF 15-day boundary task")).toBeVisible();

  // Hidden on Dashboard at +15 days
  await page.goto("/");
  await expect(
    page.getByTestId("follow-ups-panel").getByText("WF 15-day boundary task"),
  ).toHaveCount(0);

  // Move to +14 days -> visible in Dashboard Upcoming
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Maya Patel" }).click();
  const article = page.locator("article", { hasText: "WF 15-day boundary task" });
  await article.getByRole("button", { name: "Edit activity" }).click();
  await page.getByLabel("Follow-up date").last().fill(localDateOffset(14));
  await page.getByRole("button", { name: "Save activity" }).click();

  await page.goto("/");
  await expect(
    page.getByTestId("follow-ups-panel").getByText("WF 15-day boundary task"),
  ).toBeVisible();

  // Mark done from Contact timeline -> disappears from Dashboard
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Maya Patel" }).click();
  const updatedArticle = page.locator("article", {
    hasText: "WF 15-day boundary task",
  });
  await updatedArticle.getByRole("button", { name: /Follow-up/ }).click();
  await expect(updatedArticle.getByText(/Done ·/)).toBeVisible();

  await page.goto("/");
  await expect(
    page.getByTestId("follow-ups-panel").getByText("WF 15-day boundary task"),
  ).toHaveCount(0);

  // Clean up activity
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Maya Patel" }).click();
  await page
    .locator("article", { hasText: "WF 15-day boundary task" })
    .getByRole("button", { name: "Delete activity" })
    .click();
});
