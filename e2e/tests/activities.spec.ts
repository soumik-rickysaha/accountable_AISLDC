import { expect, test } from "@playwright/test";

test("log activities on contact and deal, surface on contact timeline, edit/delete, and complete follow-up on dashboard", async ({
  page,
}) => {
  // Open Enterprise Licensing deal (linked to Maya Patel)
  await page.goto("/deals");
  await page.getByPlaceholder("Search deals...").fill("Enterprise Licensing");
  await page.getByRole("link", { name: "Enterprise Licensing" }).click();

  // Verify stage_change entry is read-only
  await expect(page.getByText("Moved from Proposal to Negotiation")).toBeVisible();

  // Log a deal activity with overdue follow-up
  await page.getByLabel("Type").selectOption("call");
  await page.getByLabel("Follow-up date").fill("2025-02-01");
  await page.getByLabel("Description").fill("E2E deal follow-up task");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("E2E deal follow-up task")).toBeVisible();

  // Navigate to linked Contact (Maya Patel) and confirm deal activity surfaced
  await page.getByRole("link", { name: /Main contact: Maya Patel/ }).click();
  await expect(page.getByText("E2E deal follow-up task")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Deal: Enterprise Licensing" }).first(),
  ).toBeVisible();

  // Log a direct Contact activity, edit it, and delete it
  await page.getByLabel("Type").selectOption("note");
  await page.getByLabel("Description").fill("E2E direct contact note");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("E2E direct contact note")).toBeVisible();

  const noteCard = page.locator("article", {
    hasText: "E2E direct contact note",
  });
  await noteCard.getByRole("button", { name: "Edit activity" }).click();
  await page.getByLabel("Description").last().fill("E2E direct contact note edited");
  await page.getByRole("button", { name: "Save activity" }).click();
  await expect(page.getByText("E2E direct contact note edited")).toBeVisible();

  const editedCard = page.locator("article", {
    hasText: "E2E direct contact note edited",
  });
  await editedCard.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("E2E direct contact note edited")).toHaveCount(0);

  // Dashboard shows the overdue deal follow-up; mark done straight from Dashboard
  await page.goto("/");
  const followUps = page.getByTestId("follow-ups-panel");
  await expect(followUps.getByText("E2E deal follow-up task")).toBeVisible();
  await followUps
    .getByRole("button", { name: 'Mark "E2E deal follow-up task" done' })
    .click();
  await expect(followUps.getByText("E2E deal follow-up task")).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByTestId("follow-ups-panel").getByText("E2E deal follow-up task"),
  ).toHaveCount(0);
});
