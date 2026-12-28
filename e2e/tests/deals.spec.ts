import { expect, test } from "@playwright/test";

test("deals late badge, stage edit logs read-only stage_change, and delete removes deal", async ({
  page,
}) => {
  await page.goto("/deals");

  // Confirm late badge appears on overdue open seeded deal (POS Hardware Refresh)
  await page.getByPlaceholder("Search deals...").fill("POS Hardware Refresh");
  await expect(page.getByText("Late").first()).toBeVisible();

  // Add a fresh past-due deal via modal
  await page.getByPlaceholder("Search deals...").fill("");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.getByLabel("Name *").fill("E2E Stage Edit Deal");
  await page
    .getByLabel("Organization *")
    .selectOption({ label: "Northwind Freight (Logistics)" });
  await page.getByLabel("Value (USD)").fill("20000");
  await page.getByLabel("Expected close date").fill("2025-01-10");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();

  await page.getByPlaceholder("Search deals...").fill("E2E Stage Edit Deal");
  await page.getByRole("link", { name: "E2E Stage Edit Deal" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByText("Late")).toBeVisible();

  // Edit stage to Won -> sets prob 100%, logs read-only stage_change, removes Late
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("100");
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Moved from New to Won")).toBeVisible();
  await expect(page.getByText("Read-only", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit activity" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete activity" })).toHaveCount(0);

  // Delete deal
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(/also delete 1 activity record/)).toBeVisible();
  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(page).toHaveURL(/\/deals$/);
});
