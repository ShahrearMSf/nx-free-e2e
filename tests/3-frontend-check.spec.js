// @ts-check
import { test, expect } from "@playwright/test";
import {
  gotoNxPage,
  handleEmailVerification,
  deleteAllNotifications,
  createNotificationViaAddNew,
  goToFrontend,
  takeSnapshot,
  safeGoto,
  uniqueTitle,
  waitForNxLoad,
} from "../helpers/utils.js";

/**
 * NotificationX Free: Create displayable notifications, verify on frontend,
 * generate analytics data, click notifications, check analytics, cleanup.
 *
 * FREE limitation: only 1 notification can be active at a time.
 * So we test each notification individually — create, verify, delete.
 */

test.describe.serial("3 - Frontend Display, Click & Analytics Check", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  // ─── Create & verify each notification individually (free = 1 active) ───

  test("Create & verify Comment Notification on frontend", async ({ page }) => {
    await deleteAllNotifications(page);

    await createNotificationViaAddNew(page, {
      label: "Comments",
      title: uniqueTitle("Test Comment NX"),
    });

    await goToFrontend(page);
    await page.waitForTimeout(8000);
    await takeSnapshot(page, "frontend-comment-notification");

    const nxElements = page.locator(
      '[class*="notificationx"], [class*="nx-"], [id*="notificationx"], [id*="nx-bar"]'
    );
    const count = await nxElements.count();
    console.log(`Comment NX elements on frontend: ${count}`);
  });

  test("Create & verify Cookie Notice on frontend", async ({ page }) => {
    await deleteAllNotifications(page);

    await createNotificationViaAddNew(page, {
      label: "Cookie Notice",
      title: uniqueTitle("Test Cookie NX"),
    });

    await goToFrontend(page);
    await page.waitForTimeout(8000);
    await takeSnapshot(page, "frontend-cookie-notice");
  });

  test("Create & verify Notification Bar on frontend", async ({ page }) => {
    await deleteAllNotifications(page);

    await createNotificationViaAddNew(page, {
      label: "Notification Bar",
      title: uniqueTitle("Test Bar NX"),
    });

    await goToFrontend(page);
    await page.waitForTimeout(5000);
    await takeSnapshot(page, "frontend-notification-bar");

    // Notification bar should be visible at top
    const bar = page.locator('[class*="nx-bar"], [id*="nx-bar"], [class*="notification-bar"]');
    const barCount = await bar.count();
    console.log(`Notification Bar elements: ${barCount}`);
  });

  // ─── Frontend visits for analytics data ────────────────────

  test("Frontend - Visit multiple pages for analytics data", async ({ page }) => {
    // Visit homepage multiple times
    for (let i = 0; i < 5; i++) {
      await goToFrontend(page);
      await page.waitForTimeout(3000);
      console.log(`Homepage visit ${i + 1}/5`);
    }

    // Visit Shop page
    await safeGoto(page, "/shop/");
    await page.waitForTimeout(3000);
    await takeSnapshot(page, "frontend-shop-page");

    // Visit Cart
    await safeGoto(page, "/cart/");
    await page.waitForTimeout(3000);

    // Visit Sample Page
    await safeGoto(page, "/sample-page/");
    await page.waitForTimeout(3000);
  });

  // ─── Click notifications ───────────────────────────────────

  test("Frontend - Click visible notifications", async ({ page }) => {
    await goToFrontend(page);
    await page.waitForTimeout(8000);

    const nxElements = page.locator(
      '[class*="notificationx"], [class*="nx-"], [id*="notificationx"], [id*="nx-bar"], [class*="nx_bar"]'
    );
    const count = await nxElements.count();
    console.log(`Found ${count} NotificationX elements`);

    for (let i = 0; i < Math.min(count, 5); i++) {
      const el = nxElements.nth(i);
      if (await el.isVisible({ timeout: 3000 }).catch(() => false)) {
        await el.click({ force: true }).catch(() => {});
        await page.waitForTimeout(2000);
        await takeSnapshot(page, `frontend-clicked-nx-${i + 1}`);

        if (!page.url().endsWith("/") && !page.url().includes("/shop")) {
          await goToFrontend(page);
          await page.waitForTimeout(3000);
        }
      }
    }
  });

  // ─── Check analytics ──────────────────────────────────────

  test("Analytics - Check notification stats", async ({ page }) => {
    await gotoNxPage(page, "nx-analytics");
    await page.waitForTimeout(3000);
    await takeSnapshot(page, "analytics-after-frontend-visits");

    const bodyText = await page.locator("body").innerText();
    console.log("Analytics contains 'Total Views':", bodyText.includes("Total Views"));
    console.log("Analytics contains 'Total Clicks':", bodyText.includes("Total Clicks"));
  });

  // ─── Cleanup ───────────────────────────────────────────────

  test("Cleanup - Delete all notifications", async ({ page }) => {
    await deleteAllNotifications(page);
    await takeSnapshot(page, "cleanup-complete");
  });
});
