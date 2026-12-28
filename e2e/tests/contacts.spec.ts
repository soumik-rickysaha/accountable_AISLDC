import { expect, test } from "@playwright/test";

test("contacts status filter, duplicate email, org-change unlink warning, and delete semantics", async ({
  page,
}) => {
  // Setup org + contact + deal
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name *").fill("E2E Contact Org");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add organization" })
    .click();

  await page.goto("/contacts");
  // Add unassigned lead (default status = lead)
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name *").fill("E2E Lead Person");
  await page.getByLabel("Email").fill("dup-e2e@example.com");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add contact" })
    .click();

  // Duplicate email + assigned qualified contact
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name *").fill("E2E Linked Buyer");
  await dialog.getByLabel("Email").fill("dup-e2e@example.com");
  await dialog.getByLabel("Status").selectOption("qualified");
  await dialog.getByLabel("Organization").selectOption({ label: "E2E Contact Org" });
  await dialog.getByRole("button", { name: "Add contact" }).click();

  // Filter by status
  await page.getByRole("button", { name: "Qualified" }).click();
  await page.getByPlaceholder("Search contacts...").fill("E2E");
  await expect(page.getByRole("link", { name: "E2E Linked Buyer" })).toBeVisible();
  await expect(page.getByRole("link", { name: "E2E Lead Person" })).toHaveCount(0);

  // Add a deal linked to E2E Linked Buyer
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.getByLabel("Name *").fill("E2E Surviving Deal");
  await page.getByLabel("Organization *").selectOption({ label: "E2E Contact Org" });
  await page
    .getByLabel("Main contact")
    .selectOption({ label: "E2E Linked Buyer (dup-e2e@example.com)" });
  await page.getByLabel("Value (USD)").fill("9000");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();

  // Open deal and log an activity on it
  await page.getByPlaceholder("Search deals...").fill("E2E Surviving Deal");
  await page.getByRole("link", { name: "E2E Surviving Deal" }).click();
  await page.getByLabel("Description").fill("Deal activity stays after unlink");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Deal activity stays after unlink")).toBeVisible();

  // Open contact detail, verify org change warns & unlinks deal
  await page.getByRole("link", { name: /Main contact: E2E Linked Buyer/ }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Organization").selectOption("");
  await expect(page.getByText(/unlink this contact from 1 deal/i)).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();

  // Verify deal survived and is unlinked
  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("E2E Surviving Deal");
  await page.getByRole("link", { name: "E2E Surviving Deal" }).click();
  await expect(page.getByText("No main contact")).toBeVisible();
  await expect(page.getByText("Deal activity stays after unlink")).toBeVisible();

  // Clean up test org (cascades surviving deal) and unassigned contacts
  await page.goto("/organizations");
  await page.getByPlaceholder("Search organizations...").fill("E2E Contact Org");
  await page.getByRole("button", { name: "Delete E2E Contact Org" }).click();
  await page.getByRole("button", { name: "Delete organization" }).click();

  await page.goto("/contacts");
  await page.getByPlaceholder("Search contacts...").fill("E2E Lead Person");
  await page.getByRole("button", { name: "Delete E2E Lead Person" }).click();
  await page.getByRole("button", { name: "Delete contact" }).click();

  await page.getByPlaceholder("Search contacts...").fill("E2E Linked Buyer");
  await page.getByRole("button", { name: "Delete E2E Linked Buyer" }).click();
  await page.getByRole("button", { name: "Delete contact" }).click();
});
