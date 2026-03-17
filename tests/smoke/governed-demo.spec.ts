import { expect, test } from "@playwright/test";

test("fixture intake flows through proposal approval into the Vault", async ({ page }) => {
  await page.goto("/login?next=%2Fadmin%2Fdemo%3Ftenant%3Dquicklaunch-demo");
  await page.getByLabel("Email").fill("admin@quicklaunch.demo");
  await page.getByLabel("Password").fill("quicklaunch-demo");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/admin\/demo\?tenant=quicklaunch-demo/);
  await page.getByTestId("demo-bootstrap-button").click();
  await expect(page.getByTestId("demo-bootstrap-status")).toContainText(
    "Fixture-driven governed loop is ready for review."
  );

  await expect(page.getByTestId("demo-bootstrap-email")).toContainText("Customer launch checklist");
  await expect(page.getByTestId("demo-bootstrap-telegram")).toContainText("Ops Inbox");

  await page
    .getByTestId("demo-bootstrap-email")
    .getByRole("link", { name: "Open Interaction" })
    .click();
  await expect(page.getByText("Please capture the launch checklist and assign Ops follow-up.")).toBeVisible();

  await page.goBack();
  await expect(page.getByTestId("demo-bootstrap-proposals")).toBeVisible();
  await page
    .getByTestId("demo-bootstrap-telegram")
    .getByRole("link", { name: "Open Interaction" })
    .click();
  await expect(page.getByText("Vendor shipment is delayed two days. Capture this in Ops Inbox.")).toBeVisible();

  await page.goBack();
  await expect(page.getByTestId("demo-bootstrap-proposals")).toBeVisible();
  await page
    .locator("[data-testid^='bootstrap-proposal-']")
    .first()
    .getByRole("link", { name: "Open proposal" })
    .click();

  await expect(page.locator("[data-testid^='proposal-item-']").first()).toBeVisible();
  await expect(page.getByText("Receipts panel")).toBeVisible();
  await page.getByTestId("approve-all-button").click();
  await expect(page.getByText(/Status: approved/i)).toBeVisible();

  await page.goto("/tasks?tenant=quicklaunch-demo");
  await expect(page.getByText("Customer launch checklist")).toBeVisible();

  await page.goto("/search?tenant=quicklaunch-demo&q=Customer%20launch%20checklist&kind=task");
  await expect(page.getByText("Customer launch checklist")).toBeVisible();
});
