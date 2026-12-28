import { expect, test } from "@playwright/test";

test("organizations CRUD, duplicate names, scoped detail adds, and cascade delete", async ({
  page,
}) => {
  await page.goto("/organizations");
  await expect(page.getByRole("heading", { name: "Organizations" })).toBeVisible();

  // Add organization
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name *").fill("E2E Cascade Corp");
  await page.getByLabel("Industry").fill("Aerospace");
  await page.getByLabel("Website").fill("e2ecascade.example.com");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add organization" })
    .click();

  // Allow duplicate organization name
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name *").fill("E2E Cascade Corp");
  await page.getByLabel("Industry").fill("Marine");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add organization" })
    .click();

  // Search filters both duplicates
  const searchBox = page.getByPlaceholder("Search organizations...");
  await searchBox.fill("E2E Cascade Corp");
  await expect(page.getByRole("link", { name: "E2E Cascade Corp" })).toHaveCount(2);

  // Open Aerospace one via sorting / clicking
  await searchBox.fill("Aerospace");
  await page.getByRole("link", { name: "E2E Cascade Corp" }).first().click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);

  // Scoped + Add contact & + Add deal pre-filled with this org
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name *").fill("E2E Scoped Contact");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add contact" })
    .click();
  await expect(page.getByRole("link", { name: "E2E Scoped Contact" })).toBeVisible();

  await page.getByRole("button", { name: "Add deal" }).last().click();
  await page.getByLabel("Name *").fill("E2E Scoped Deal");
  await page.getByLabel("Value (USD)").fill("15000");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();
  await expect(page.getByRole("link", { name: "E2E Scoped Deal" })).toBeVisible();

  // Edit org
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Notes").fill("Updated via E2E");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Updated via E2E")).toBeVisible();

  // Cancel delete keeps org
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByText(/also delete 1 contact, 1 deal, and 0 activity records/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "E2E Cascade Corp" })).toBeVisible();

  // Confirm cascade delete removes org + contact + deal
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  await page.goto("/contacts");
  await page.getByPlaceholder("Search contacts...").fill("E2E Scoped Contact");
  await expect(page.getByText("No contacts found")).toBeVisible();

  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("E2E Scoped Deal");
  await expect(page.getByText("No deals found")).toBeVisible();

  // Clean up duplicate Marine org
  await page.goto("/organizations");
  await page.getByPlaceholder("Search organizations...").fill("E2E Cascade Corp");
  await page.getByRole("button", { name: "Delete E2E Cascade Corp" }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("No organizations found")).toBeVisible();
});
