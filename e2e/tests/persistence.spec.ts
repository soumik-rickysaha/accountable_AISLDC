import { expect, test } from "@playwright/test";

test("dashboard KPIs update immediately and persist across full reload after mutations", async ({
  page,
}) => {
  await page.goto("/");
  const overdueBefore = Number(
    (await page.getByTestId("overdue-stat").textContent())?.trim() ?? "0",
  );

  // Add a deal in Won stage worth $25,000
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.getByLabel("Name *").fill("E2E Persist Won Deal");
  await page
    .getByLabel("Organization *")
    .selectOption({ label: "Northwind Freight (Logistics)" });
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByLabel("Value (USD)").fill("25000");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();

  // Navigate to the new deal and add an overdue follow-up
  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("E2E Persist Won Deal");
  await page.getByRole("link", { name: "E2E Persist Won Deal" }).click();
  await page.getByLabel("Follow-up date").fill("2025-03-01");
  await page.getByLabel("Description").fill("E2E persist overdue task");
  await page.getByRole("button", { name: "Log activity" }).click();

  // Reload Dashboard and confirm overdue count incremented
  await page.goto("/");
  await page.reload();
  await expect(page.getByTestId("overdue-stat")).toHaveText(
    String(overdueBefore + 1),
  );
  const followUps = page.getByTestId("follow-ups-panel");
  await expect(followUps.getByText("E2E persist overdue task")).toBeVisible();

  // Clean up
  await followUps.getByRole("link", { name: /E2E persist overdue task/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete deal" }).click();
});
