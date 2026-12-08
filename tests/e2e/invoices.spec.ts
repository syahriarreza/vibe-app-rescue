import { expect, test, type Page } from "@playwright/test";

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/invoices$/);
}

test("a new user signs up, creates an invoice, sees it in the list and marks it as sent", async ({ page }) => {
  const email = uniqueEmail("e2e");

  await page.goto("/register");
  await page.getByLabel("Full name").fill("Erin Example");
  await page.getByLabel("Company (optional)").fill("Example Consulting");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page).toHaveURL(/\/invoices$/);
  await expect(page.getByTestId("current-user")).toHaveText(email);
  await expect(page.getByText("No invoices yet.")).toBeVisible();

  await page.getByRole("link", { name: "New invoice" }).click();
  await page.getByLabel("Client name").fill("Acme Corp");
  await page.getByLabel("Client email").fill("ap@acme.example");
  await page.getByLabel("Due date").fill("2027-01-31");

  const rows = page.getByTestId("line-item");
  await rows.nth(0).getByLabel("Description").fill("Consulting hours");
  await rows.nth(0).getByLabel("Quantity").fill("3");
  await rows.nth(0).getByLabel("Unit price").fill("120");
  await page.getByRole("button", { name: "+ Add item" }).click();
  await rows.nth(1).getByLabel("Description").fill("Hosting");
  await rows.nth(1).getByLabel("Quantity").fill("1");
  await rows.nth(1).getByLabel("Unit price").fill("49.99");
  await expect(page.getByTestId("form-total")).toHaveText("$409.99");

  await page.getByRole("button", { name: "Create invoice" }).click();

  await expect(page).toHaveURL(/\/invoices\/\d+$/);
  await expect(page.getByTestId("invoice-number")).toHaveText("INV-0001");
  await expect(page.getByTestId("invoice-total")).toHaveText("$409.99");
  await expect(page.getByTestId("invoice-status")).toHaveText("DRAFT");

  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByTestId("invoice-status")).toHaveText("SENT");

  await page.getByRole("link", { name: "← All invoices" }).click();
  const listRow = page.getByTestId("invoice-row");
  await expect(listRow).toHaveCount(1);
  await expect(listRow).toContainText("Acme Corp");
  await expect(listRow).toContainText("$409.99");
});

test("a seeded user logs in, sees only their invoices and can search them", async ({ page }) => {
  await login(page, "alice@example.com", "alice-demo-pass");

  const rows = page.getByTestId("invoice-row");
  await expect(rows).toHaveCount(3);
  await expect(page.getByText("Lakeside Apartments")).toHaveCount(0); // Bob's client

  await page.getByPlaceholder("Search client or number").fill("contoso");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Contoso Coffee");

  await rows.first().getByRole("link").click();
  await expect(page.getByTestId("invoice-number")).toHaveText("INV-0002");
  await expect(page.getByTestId("invoice-total")).toHaveText("$1,800.00");
});

test("wrong password shows an error and logging out ends the session", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("bob@example.com");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Invalid email or password");

  await login(page, "bob@example.com", "bob-demo-pass");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/invoices");
  await expect(page).toHaveURL(/\/login$/);
});

test("the admin sees every account on the admin page", async ({ page }) => {
  await login(page, "admin@example.com", "admin-demo-pass");
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByTestId("admin-user-row").filter({ hasText: "alice@example.com" })).toBeVisible();
  await expect(page.getByTestId("admin-user-row").filter({ hasText: "bob@example.com" })).toBeVisible();
});
