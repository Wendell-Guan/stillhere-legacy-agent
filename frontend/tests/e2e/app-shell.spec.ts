import { readFile } from "node:fs/promises";
import path from "node:path";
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
      { path: "/journal", label: "Journal" },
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

  test("/home renders the styled mood check-in surface", async ({ page }) => {
    await page.goto("/home");

    await expect(
      page.getByRole("heading", { name: /today's mood check-in/i }),
    ).toBeVisible();

    const styles = await page.evaluate(() => {
      const read = (selector: string) => {
        const element = document.querySelector(selector);

        if (!element) {
          return null;
        }

        const style = window.getComputedStyle(element);

        return {
          backgroundImage: style.backgroundImage,
          display: style.display,
          height: style.height,
          paddingTop: style.paddingTop,
          position: style.position,
          width: style.width,
        };
      };

      return {
        logo: read(".checkin-brand-logo"),
        screen: read(".checkin-screen"),
        grid: read(".mood-grid"),
        save: read(".save-checkin"),
      };
    });

    expect(styles.screen).toMatchObject({
      display: "block",
      paddingTop: "40px",
      position: "relative",
    });
    expect(styles.screen?.backgroundImage).not.toBe("none");
    expect(styles.logo?.width).toBe("34px");
    expect(styles.logo?.height).toBe("34px");
    expect(styles.grid?.display).toBe("grid");
    expect(styles.save?.height).toBe("64px");
  });

  test("journal opens as a list and composes entries from the floating action", async ({ page }) => {
    await page.goto("/journal");

    await expect(page.getByRole("heading", { name: "Journal" })).toBeVisible();
    await expect(page.getByText("A gentle record of your days")).toBeVisible();
    await expect(page.getByText("The morning felt quiet and kind.")).toBeVisible();
    await expect(page.getByText(/遗嘱/)).toHaveCount(0);

    await page.getByRole("link", { name: "Create journal entry" }).click();
    await expect(page).toHaveURL(/\/journal\/new$/);
    await expect(page.getByRole("heading", { name: "Record your entry" })).toBeVisible();

    await page.getByRole("button", { name: "Stop recording" }).click();
    await expect(page.getByRole("heading", { name: "Review your draft" })).toBeVisible();
    await expect(page.getByText(/遗嘱/)).toHaveCount(0);

    const routineEntity = page.locator(".journal-entity-routine");
    await expect(routineEntity).toContainText("remember to call David on his birthday");

    const entityStyles = await routineEntity.evaluate((element) => {
      const styles = window.getComputedStyle(element);

      return {
        boxDecorationBreak:
          styles.getPropertyValue("box-decoration-break") ||
          styles.getPropertyValue("-webkit-box-decoration-break"),
        display: styles.display,
      };
    });

    expect(entityStyles.display).toBe("inline");
    expect(entityStyles.boxDecorationBreak).toContain("clone");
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

  test("dashboard setup prompts navigate to concrete setup surfaces", async ({ page }) => {
    await page.goto("/dashboard");

    await page.getByRole("link", { name: /Add emergency contact/i }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole("heading", { name: /Legacy setup/i })).toBeVisible();

    await page.goto("/dashboard");
    await page.getByRole("link", { name: /Add protected assets/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/assets$/);
    await expect(page.getByText("My Assets")).toBeVisible();

    await page.goto("/dashboard");
    await page.getByRole("link", { name: /Set recipient unlock phrase/i }).click();
    await expect(page).toHaveURL(/\/profile\/secret$/);
    await expect(
      page.getByRole("heading", { name: /Recipient unlock phrase/i }),
    ).toBeVisible();
  });

  test("profile shows legacy setup controls", async ({ page }) => {
    await page.goto("/profile");

    const caretakerButton = page.getByRole("button", { name: "Caretaker" });
    await caretakerButton.click();
    await expect(caretakerButton).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: /Add emergency contact/i }).click();
    await expect(page.getByText(/Sarah \(sister\) - demo verified/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /My legacy plan/i })).toHaveAttribute(
      "href",
      "/profile/summary",
    );
    await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
  });

  test("profile summary is the permanent legacy plan hub", async ({ page }) => {
    await page.goto("/profile");

    await page.getByRole("link", { name: /My legacy plan/i }).click();
    await expect(page).toHaveURL(/\/profile\/summary$/);
    await expect(
      page.getByRole("heading", { name: "My Legacy Plan" }),
    ).toBeVisible();
    await expect(page.getByText(/Setup progress/i)).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("asset setup avoids revealing sensitive legacy data", async ({ page }) => {
    await page.goto("/dashboard/assets");

    await expect(page.getByText("Seattle Family Home")).toBeVisible();
    await expect(page.getByText(/without exposing full credentials/i)).toBeVisible();
    await expect(page.getByText(/not real data in Phase 1/i)).toBeVisible();
    await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
  });

  test.describe("public verification routes", () => {
    const publicRoutes = [
      {
        path: "/auth/verify",
        heading: /Verify your StillHere account/i,
        copy: /does not unlock private legacy content/i,
      },
      {
        path: "/verify-death",
        heading: /Help verify an owner's status/i,
        copy: /No delivery happens from a missed check-in alone/i,
      },
      {
        path: "/legacy-portal",
        heading: /Legacy portal preview/i,
        copy: /benign demo data only/i,
      },
    ];

    for (const route of publicRoutes) {
      test(`route ${route.path} renders without owner navigation`, async ({ page }) => {
        await page.goto(route.path);

        await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
        await expect(page.getByText(route.copy)).toBeVisible();
        await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
        await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
      });
    }
  });

  test("emergency contact verification stays simulated and locked", async ({ page }) => {
    await page.goto("/verify-death");

    await expect(page.getByText(/Release remains locked/i)).toBeVisible();
    await expect(page.getByText(/real identity\/contact verification is future backend work/i)).toBeVisible();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Submit simulated verification/i }).click();

    await expect(page.getByText(/Verification report received/i)).toBeVisible();
    await expect(page.getByText(/Private delivery is still locked/i)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
  });

  test("legacy portal reveals only scoped simulated preview cards", async ({ page }) => {
    await page.goto("/legacy-portal");

    await expect(page.getByText(/Preview locked/i)).toBeVisible();
    await expect(page.getByText(/Nothing private is exposed/i)).toBeVisible();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Unlock scoped demo preview/i }).click();

    await expect(page.getByText(/Scoped preview unlocked/i)).toBeVisible();
    await expect(page.getByText(/Context note/i)).toBeVisible();
    await expect(page.getByText(/Asset category/i)).toBeVisible();
    await expect(page.getByText(/not passwords or private secrets/i)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
  });

  test("deployment guidance documents phase 1 hosting choices", async () => {
    const deploymentDoc = await readFile(
      path.join(process.cwd(), "DEPLOYMENT.md"),
      "utf8",
    );

    expect(deploymentDoc).toContain("Use Cloud Run for the frontend service during Phase 1.");
    expect(deploymentDoc).toContain("Firebase Hosting rewrites");
    expect(deploymentDoc).toContain("Static export");
    expect(deploymentDoc).toContain("Environment Variables");
    expect(deploymentDoc).toContain("npm run lint");
    expect(deploymentDoc).toContain("npm run build");
    expect(deploymentDoc).toContain("npm run test:e2e");
  });
});
