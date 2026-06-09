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

  test("Google sign-in does not include a demo auth bypass", async () => {
    const loginSource = await readFile(
      path.join(process.cwd(), "src/app/login/page.tsx"),
      "utf8",
    );
    const authSource = await readFile(
      path.join(process.cwd(), "src/components/AuthContext.tsx"),
      "utf8",
    );
    const successSource = await readFile(
      path.join(process.cwd(), "src/app/onboarding/success/page.tsx"),
      "utf8",
    );
    const dataSource = await readFile(
      path.join(process.cwd(), "src/lib/stillhere-data.ts"),
      "utf8",
    );
    const readinessSource = await readFile(
      path.join(process.cwd(), "src/lib/stillhere-readiness.ts"),
      "utf8",
    );
    const secretSource = await readFile(
      path.join(process.cwd(), "src/app/(main)/profile/secret/page.tsx"),
      "utf8",
    );

    expect(loginSource).toContain("signInWithPopup");
    expect(loginSource).toContain("GoogleAuthProvider");
    expect(loginSource).not.toContain("DEMO_AUTH_USER_ID");
    expect(loginSource).not.toContain("isDemoAuthMode");
    expect(authSource).not.toContain("DEMO_AUTH_USER_ID");
    expect(successSource).not.toContain("DEMO_AUTH_USER_ID");
    expect(successSource).not.toContain("demo_user");
    expect(dataSource).toContain("BACKEND_AUTH_SESSION_MESSAGE");
    expect(dataSource).toContain("Missing bearer token");
    expect(dataSource).toContain("stillHereErrorMessage");
    expect(readinessSource).toContain("stillHereErrorMessage");
    expect(secretSource).toContain("const saved = await saveNow()");
  });

  test("onboarding UAT regressions are guarded in source", async () => {
    const liveSource = await readFile(
      path.join(process.cwd(), "src/app/onboarding/live/page.tsx"),
      "utf8",
    );
    const summarySource = await readFile(
      path.join(process.cwd(), "src/components/LegacySummary.tsx"),
      "utf8",
    );
    const globalsSource = await readFile(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );

    expect(liveSource).toContain("const REVIEW_TURN_THRESHOLD = 8");
    expect(liveSource).toContain("res.readyToReview");
    expect(liveSource).toContain("isDonePhrase");
    expect(liveSource).not.toContain('res.snapshot.assets?.length && step === "legacy"');
    expect(globalsSource).toContain("flex: 1 1 auto;");

    expect(summarySource).toContain("Save changes");
    expect(summarySource).toContain("updateOnboardingSectionDraft");
    expect(summarySource).not.toContain('label: "Category"');
    expect(summarySource).not.toContain("<span>Edit details</span>");
    expect(summarySource).not.toContain("<span>Add more</span>");
  });

  test("onboarding live keeps reviews inside the conversation flow", async ({ page }) => {
    await page.goto("/onboarding/live");

    await expect(page.getByRole("heading", { name: "Live Conversation" })).toBeVisible();
    await expect(page.getByText("Agent is listening")).toBeVisible();
    await expect(page.getByText("Trusted friend")).toBeVisible();

    await page.getByRole("button", { name: "Review what I said" }).click();
    await expect(page).toHaveURL(/\/onboarding\/live$/);
    const peopleDialog = page.getByRole("dialog", {
      name: "Review the important people in your life",
    });
    await expect(peopleDialog).toBeVisible();
    await peopleDialog.getByRole("button", { name: "Edit details" }).click();
    await expect(peopleDialog.getByLabel("Primary label")).toHaveValue("Trusted friend");
    await peopleDialog.getByRole("button", { name: "Keep these people" }).click();

    await expect(page.getByText("Blue folder").first()).toBeVisible();
    await page.getByRole("button", { name: "Review what I said" }).click();
    const assetsDialog = page.getByRole("dialog", {
      name: "Review your assets and clues",
    });
    await expect(assetsDialog).toBeVisible();
    await expect(assetsDialog.getByText("Seattle home")).toBeVisible();
    await assetsDialog.getByRole("button", { name: "Keep these clues" }).click();

    await expect(page.getByText("Agent is speaking")).toBeVisible();
    await expect(page.getByRole("button", { name: "Review my plan" })).toBeVisible();
    await page.getByRole("button", { name: "Review my plan" }).click();
    await expect(page).toHaveURL(/\/onboarding\/summary$/);
  });

  test("legacy onboarding subroutes redirect into the live conversation host", async ({ page }) => {
    await page.goto("/onboarding/review");
    await page.waitForURL(/\/onboarding\/live\?sheet=people$/);
    await expect(
      page.getByRole("dialog", { name: "Review the important people in your life" }),
    ).toBeVisible();

    await page.goto("/onboarding/property");
    await page.waitForURL(/\/onboarding\/live\?sheet=assets$/);
    await expect(page.getByRole("dialog", { name: "Review your assets and clues" })).toBeVisible();

    await page.goto("/onboarding/legacy");
    await page.waitForURL(/\/onboarding\/live\?step=legacy$/);
    await expect(page.getByText("Blue folder").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Review what I said" })).toBeVisible();
  });

  test("onboarding summary edits stay in-place and back returns to live wrap-up", async ({ page }) => {
    await page.goto("/onboarding/summary");

    await expect(page.getByRole("heading", { name: "My Legacy Plan" })).toBeVisible();
    await page.getByRole("button", { name: "Edit important people" }).click();
    const editor = page.getByRole("dialog", { name: "Edit Important people" });
    await expect(editor).toBeVisible();
    await expect(page).toHaveURL(/\/onboarding\/summary$/);
    await editor.getByLabel("Name or label").fill("James");
    await editor.getByLabel("Relationship").fill("son");
    await editor.getByRole("button", { name: "Save changes" }).click();
    await expect(editor).toHaveCount(0);
    await expect(page.getByText("James", { exact: true })).toBeVisible();
    await expect(page.getByText("son", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit details" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add more" })).toHaveCount(0);

    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForURL(/\/onboarding\/live\?step=wrap-up$/);
    await expect(page.getByRole("button", { name: "Review my plan" })).toBeVisible();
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

        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);

        return {
          backgroundImage: style.backgroundImage,
          bottom: rect.bottom,
          centerX: rect.left + rect.width / 2,
          display: style.display,
          height: style.height,
          left: rect.left,
          paddingTop: style.paddingTop,
          position: style.position,
          right: rect.right,
          width: style.width,
        };
      };

      return {
        frame: read(".app-frame"),
        florals: read(".checkin-florals"),
        panel: read(".mood-panel"),
        screen: read(".checkin-screen"),
        grid: read(".mood-grid"),
        save: read(".save-checkin"),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      };
    });

    expect(styles.screen).toMatchObject({
      display: "block",
      paddingTop: "30px",
      position: "relative",
    });
    expect(styles.screen?.backgroundImage).not.toBe("none");
    expect(styles.grid?.display).toBe("grid");
    expect(styles.save?.height).toBe("52px");

    if (!styles.frame || !styles.panel || !styles.florals) {
      throw new Error("Expected Check-in frame, mood panel, and floral layer to render.");
    }

    expect(Math.abs(styles.panel.centerX - styles.frame.centerX)).toBeLessThanOrEqual(1);
    expect(Math.abs(styles.panel.left - (styles.viewportWidth - styles.panel.right))).toBeLessThanOrEqual(1);
    expect(styles.florals.position).toBe("fixed");
    expect(Math.abs(styles.viewportHeight - styles.florals.bottom)).toBeLessThanOrEqual(1);
  });

  test("journal opens as a list and composes entries from the floating action", async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem("firebase_id_token", "test-token");
      window.sessionStorage.setItem("firebase_uid", "owner_a");
    });
    await page.route("**/api/journal/entries", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ userId: "owner_a", entries: [] }),
        });
      }
    });

    await page.goto("/journal");

    await expect(page.getByRole("heading", { name: "Journal" })).toBeVisible();
    await expect(page.getByText("A gentle record of your days")).toBeVisible();
    await expect(page.getByText("No journal entries yet")).toBeVisible();
    await expect(page.getByText(/Nothing is sent to AI/i)).toBeVisible();
    await expect(page.getByText(/Emma|Daniel|demo_user/i)).toHaveCount(0);
    await expect(page.getByText(/遗嘱/)).toHaveCount(0);

    await page.getByRole("link", { name: "Create journal entry" }).click();
    await expect(page).toHaveURL(/\/journal\/new$/);
    await expect(page.getByRole("heading", { name: "Record your entry" })).toBeVisible();
    await expect(page.getByText(/David|Seattle|house-in-seattle/i)).toHaveCount(0);
  });

  test("dashboard redirects to the profile account hub", async ({ page }) => {
    await page.goto("/dashboard");

    await page.waitForURL("**/profile");
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
  });

  test("legacy dashboard subroutes redirect into the plan center", async ({ page }) => {
    await page.goto("/dashboard/assets");

    await page.waitForURL(/\/profile\/plan$/);
    await expect(page.getByRole("heading", { name: "My Legacy Plan" })).toBeVisible();
    await expect(page.getByText(/Property & assets/i)).toBeVisible();

    await page.goto("/dashboard/routines");
    await page.waitForURL(/\/profile\/plan$/);
    await expect(page.getByRole("heading", { name: "Future routines" })).toBeVisible();
  });

  test("profile shows account identity and plan entry points", async ({ page }) => {
    await page.goto("/profile");

    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Account identity/i })).toHaveCount(0);
    await expect(page.getByText(/Legacy setup/i)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /StillHere owner/i })).toBeVisible();
    await expect(page.getByText("Local preview").first()).toBeVisible();
    await expect(page.getByText(/Demo account|Emma|Daniel|demo_user/i)).toHaveCount(0);
    await expect(page.getByRole("link", { name: /My Legacy Plan/i })).toHaveAttribute(
      "href",
      "/profile/plan",
    );
    await expect(page.getByText(/Backend readiness/i)).toBeVisible();
    await expect(page.getByText(/Emergency contact/i)).toBeVisible();
    await expect(page.getByText(/Delivery remains locked/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /API usage/i })).toHaveCount(0);
    await expect(page.getByText(/not a legal will replacement/i)).toBeVisible();
  });

  test("profile sign out requires confirmation", async ({ page }) => {
    await page.goto("/profile");

    await page.getByRole("button", { name: /^Sign out$/ }).click();
    const overlay = page.locator(".app-modal-overlay");
    const dialog = page.getByRole("dialog", { name: /Sign out/i });
    const panel = overlay.locator(".app-confirm-dialog");
    await expect(dialog).toBeVisible();
    await expect(overlay).toHaveCSS("position", "fixed");

    const dialogLayout = await panel.evaluate((element) => {
      const rect = element.getBoundingClientRect();

      return {
        centerY: rect.top + rect.height / 2,
        viewportCenterY: window.innerHeight / 2,
      };
    });

    expect(Math.abs(dialogLayout.centerY - dialogLayout.viewportCenterY)).toBeLessThanOrEqual(3);

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("dialog", { name: /Sign out/i })).toHaveCount(0);

    await page.getByRole("button", { name: /^Sign out$/ }).click();
    await page
      .getByRole("dialog", { name: /Sign out/i })
      .getByRole("button", { name: /^Sign out$/ })
      .click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("account settings reset action requires confirmation", async ({ page }) => {
    await page.goto("/profile/settings");

    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByLabel("Language")).toHaveValue("English (US)");
    await expect(page.getByRole("group", { name: "Check-in frequency" })).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Emergency verification threshold" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Voice clone consent" })).toBeVisible();
    await expect(page.getByText(/Active|Needs setup|Paused/).first()).toBeVisible();
    await expect(page.getByText("36% used")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Reset account data" })).toBeVisible();
    await page.getByRole("button", { name: "Reset account data" }).click();

    const overlay = page.locator(".app-modal-overlay");
    const dialog = page.getByRole("dialog", { name: /Reset account data/i });
    await expect(dialog).toBeVisible();
    await expect(overlay).toHaveCSS("position", "fixed");
    await expect(dialog).toContainText("Your Google account is not deleted.");

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("profile plan is the permanent legacy plan hub", async ({ page }) => {
    await page.goto("/profile");

    await page.getByRole("link", { name: /My legacy plan/i }).click();
    await expect(page).toHaveURL(/\/profile\/plan$/);
    await expect(
      page.getByRole("heading", { name: "My Legacy Plan" }),
    ).toBeVisible();
    await expect(page.getByText(/Backend readiness/i)).toBeVisible();
    await expect(
      page.getByText(/Readiness unavailable|Loading readiness/i).first(),
    ).toBeVisible();
    await expect(page.getByText(/Setup progress/i)).toHaveCount(0);
    await expect(page.getByText(/Agent is listening/i)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Future routines" })).toBeVisible();
    await expect(page.getByText("Add your first trusted person")).toBeVisible();
    await expect(page.getByText("No digital accounts yet")).toBeVisible();
    await expect(page.getByText(/Emma|Daniel|demo_user/i)).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

    await page.getByRole("button", { name: /Edit important people/i }).click();
    await expect(page).toHaveURL(/\/profile\/plan\/people$/);
    await expect(page.getByRole("heading", { name: "People", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back" })).toBeVisible();

    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/profile\/plan$/);
  });

  test("profile plan module routes render backend-backed editors", async ({ page }) => {
    const modules = [
      {
        path: "/profile/plan/people",
        heading: "People",
        add: "Add person",
        field: "No trusted people yet",
      },
      {
        path: "/profile/plan/assets",
        heading: "Assets",
        add: "Add asset",
        field: "No assets yet",
      },
      {
        path: "/profile/plan/digital-accounts",
        heading: "Digital Accounts",
        add: "Add digital account",
        field: "No digital accounts yet",
      },
      {
        path: "/profile/plan/bills",
        heading: "Bills",
        add: "Add bill",
        field: "No bills or subscriptions yet",
      },
      {
        path: "/profile/plan/routines",
        heading: "Routines",
        add: "Add routine",
        field: "No future routines yet",
      },
      {
        path: "/profile/plan/wishes",
        heading: "Wishes",
        add: "Add wish",
        field: "No personal wishes yet",
      },
    ];

    for (const planModule of modules) {
      await page.goto(planModule.path);
      await expect(
        page.getByRole("heading", { name: planModule.heading, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: planModule.add }).first()).toBeVisible();
      await expect(page.getByText(planModule.field)).toBeVisible();
      await expect(page.getByRole("link", { name: "Back" })).toBeVisible();
    }

    await page.goto("/profile/plan/assets");
    await page.getByRole("button", { name: "Add asset" }).first().click();
    await expect(
      page.locator("select").first().locator("option", { hasText: "Crypto Wallet" }),
    ).toHaveCount(0);

    await page.goto("/profile/plan/digital-accounts");
    await expect(page.getByText(/Crypto belongs in Digital Accounts/i)).toBeVisible();
  });

  test("people module does not expose owner-editable contact verification", async () => {
    const peopleSource = await readFile(
      path.join(process.cwd(), "src/app/(main)/profile/plan/people/page.tsx"),
      "utf8",
    );

    expect(peopleSource).toContain('label="Name"');
    expect(peopleSource).toContain('label="Relationship"');
    expect(peopleSource).toContain('label="Roles"');
    expect(peopleSource).toContain('label="Note"');
    expect(peopleSource).not.toContain("Contact verified");
    expect(peopleSource).not.toContain('label="Verified"');
    expect(peopleSource).not.toContain("updateContact(contact.id, { verified })");
    expect(peopleSource).not.toContain("ModuleToggle");
  });

  test("unlock phrase only saves from explicit update action", async ({ page }) => {
    await page.goto("/profile/secret");

    await expect(
      page.getByRole("heading", { name: "Unlock phrase", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Typing here does not save/i)).toBeVisible();
    const input = page.locator('input[type="text"]');
    await input.fill("open sesame");
    await expect(page.getByText("Unsaved draft")).toBeVisible();
    await expect(page.getByRole("button", { name: "Update phrase" })).toBeEnabled();
  });

  test("profile summary compatibility route redirects to the plan hub", async ({ page }) => {
    await page.goto("/profile/summary");

    await page.waitForURL("**/profile/plan");
    await expect(page.getByRole("heading", { name: "My Legacy Plan" })).toBeVisible();
    await expect(page.getByText(/Passwords and seed phrases are not stored here/i)).toBeVisible();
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
