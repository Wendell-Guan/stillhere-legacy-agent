import { expect, test } from "@playwright/test";

test.describe("app shell", () => {
  test("root route redirects to /login", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL("**/login");
    expect(page.url()).toContain("/login");
  });

  test("metadata describes StillHere as legacy delivery", async ({ page }) => {
    await page.goto("/login");
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");

    expect(description).toContain("legacy delivery");
    expect(description).toContain("context management");
  });

  test("/login shows StillHere branding", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "StillHere" })).toBeVisible();
  });

  test.describe("owner route navigation", () => {
    const ownerRoutes = [
      { path: "/home", label: "Check-in" },
      { path: "/dashboard", label: "Dashboard" },
      { path: "/profile", label: "Profile" },
    ];

    for (const route of ownerRoutes) {
      test(`route ${route.path} exposes bottom navigation`, async ({ page }) => {
        await page.goto(route.path);

        const nav = page.getByRole("navigation", { name: "Primary" });
        await expect(nav).toBeVisible();

        for (const item of ownerRoutes) {
          const link = nav.getByRole("link", { name: item.label });
          await expect(link).toBeVisible();
          await expect(link).toHaveAttribute("href", item.path);
        }
      });
    }
  });

  test("dashboard shows setup completeness and missing tasks", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: /setup readiness/i })).toBeVisible();
    await expect(page.getByText("40%")).toBeVisible();
    await expect(page.getByText(/Missing setup tasks/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Add emergency contact/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Set recipient unlock phrase/i })).toBeVisible();
    await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
  });
});
