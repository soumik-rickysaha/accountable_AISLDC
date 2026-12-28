import { expect, test, type Locator, type Page } from "@playwright/test";

async function dragCardTo(page: Page, card: Locator, target: Locator) {
  const srcBox = await card.boundingBox();
  const dstBox = await target.boundingBox();
  if (!srcBox || !dstBox) throw new Error("Missing bounding box for drag.");
  await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + 20);
  await page.mouse.down();
  await page.mouse.move(srcBox.x + srcBox.width / 2 + 12, srcBox.y + 20, {
    steps: 4,
  });
  await page.mouse.move(
    dstBox.x + dstBox.width / 2,
    dstBox.y + Math.min(dstBox.height / 2, 160),
    { steps: 12 },
  );
  await page.mouse.up();
}

test("pipeline shows 6 columns, adds deal inside column, drags across columns, and persists reorder", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();

  // Verify all 6 columns exist
  for (const stage of [
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]) {
    await expect(page.getByTestId(`pipeline-column-${stage}`)).toBeVisible();
  }

  // Won & Lost show "closed" (no expected revenue)
  await expect(page.getByTestId("col-exp-Won")).toHaveText("closed");
  await expect(page.getByTestId("col-exp-Lost")).toHaveText("closed");

  // Capture initial open total
  const openTotalBefore = await page.getByTestId("open-total-value").textContent();

  // Add deal directly inside New column
  const newCol = page.getByTestId("pipeline-column-New");
  await newCol.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name *").fill("E2E Pipeline Mover");
  await page
    .getByLabel("Organization *")
    .selectOption({ label: "Northwind Freight (Logistics)" });
  await page.getByLabel("Value (USD)").fill("10000");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();

  await expect(newCol.getByText("E2E Pipeline Mover")).toBeVisible();
  const openTotalWithNew = await page.getByTestId("open-total-value").textContent();
  expect(openTotalWithNew).not.toBe(openTotalBefore);

  // Drag E2E Pipeline Mover from New -> Won
  const moverCard = newCol.locator('[data-testid^="deal-card-"]', {
    hasText: "E2E Pipeline Mover",
  });
  const wonCol = page.getByTestId("pipeline-column-Won");
  await dragCardTo(page, moverCard, wonCol);

  await expect(wonCol.getByText("E2E Pipeline Mover")).toBeVisible();
  await expect(page.getByTestId("open-total-value")).toHaveText(openTotalBefore ?? "");

  // Reload and confirm persistence & click-through to detail
  await page.reload();
  const persistedCard = page
    .getByTestId("pipeline-column-Won")
    .getByRole("link", { name: "E2E Pipeline Mover" });
  await expect(persistedCard).toBeVisible();
  await persistedCard.click();
  await expect(page.getByText("Moved from New to Won")).toBeVisible();
  await expect(page.getByText("100%")).toBeVisible();

  // Clean up test deal
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(page).toHaveURL(/\/deals$/);
});

test("pipeline within-column reorder persists across reload without stage-change entry", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const qualCol = page.getByTestId("pipeline-column-Qualified");
  const cards = qualCol.locator('[data-testid^="deal-card-"]');
  const firstBefore = (await cards.nth(0).locator("a").textContent())?.trim();
  const secondBefore = (await cards.nth(1).locator("a").textContent())?.trim();
  expect(firstBefore).toBeTruthy();
  expect(secondBefore).toBeTruthy();

  // Drag the second card above the first card inside Qualified
  const firstBox = await cards.nth(0).boundingBox();
  const secondBox = await cards.nth(1).boundingBox();
  if (!firstBox || !secondBox) throw new Error("Missing card bounding box");
  await page.mouse.move(
    secondBox.x + secondBox.width / 2,
    secondBox.y + 18,
  );
  await page.mouse.down();
  await page.mouse.move(
    firstBox.x + firstBox.width / 2,
    firstBox.y + 12,
    { steps: 14 },
  );
  await page.mouse.up();

  await expect(cards.nth(0).locator("a")).toHaveText(secondBefore ?? "");
  await page.reload();
  await expect(
    page
      .getByTestId("pipeline-column-Qualified")
      .locator('[data-testid^="deal-card-"]')
      .nth(0)
      .locator("a"),
  ).toHaveText(secondBefore ?? "");

  // Confirm no fake "Moved from Qualified to Qualified" entry was created
  await page
    .getByTestId("pipeline-column-Qualified")
    .locator('[data-testid^="deal-card-"]')
    .nth(0)
    .locator("a")
    .click();
  await expect(page.getByText("Moved from Qualified to Qualified")).toHaveCount(0);
});
