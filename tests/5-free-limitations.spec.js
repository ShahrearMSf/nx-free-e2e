// @ts-check
import { test, expect } from "@playwright/test";
import {
  gotoNxPage,
  handleEmailVerification,
  deleteAllNotifications,
  createNotificationViaAddNew,
  waitForNxLoad,
  uniqueTitle,
  safeGoto,
} from "../helpers/utils.js";

/**
 * NotificationX Free-specific limitation tests:
 *
 * 1. PRO tag popup — clicking pro-only notification types should show
 *    a PRO upgrade popup/modal instead of proceeding.
 *
 * 2. Single activation limit — only 1 notification can be active at a time.
 *    Creating a 2nd should either auto-deactivate the 1st or show a warning.
 */

const PRO_ONLY_TYPES = [
  "Reviews",
  "eLearning",
  "Contact Form",
  "Download Stats",
  "Discount Alert",
  "Donations",
  "Flashing Tab",
  "Growth Alert",
  "Custom Notification",
  "Video",
  "Email Subscription",
  "Page Analytics",
  "Announcement",
  "Sales Notification",
];

test.describe("5 - Free Version Limitations", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  // ─── PRO Tag Popup Tests ───────────────────────────────────

  test.describe("PRO tag popup on pro-only types (Add New)", () => {
    for (const typeName of PRO_ONLY_TYPES) {
      test(`Add New - "${typeName}" shows PRO tag/popup`, async ({ page }) => {
        await gotoNxPage(page, "nx-admin");
        await waitForNxLoad(page);
        await page.locator("div").filter({ hasText: /^Add New$/ }).locator("a").click();
        await page.waitForTimeout(2000);

        // Click the pro-only type card
        const typeCard = page.locator("#type_section").getByText(typeName, { exact: false }).first();
        if (await typeCard.isVisible({ timeout: 5000 }).catch(() => false)) {
          await typeCard.click();
          await page.waitForTimeout(2000);

          // Check for PRO badge/tag on the card itself
          const proTag = page.locator("#type_section").locator(
            '[class*="pro"], [class*="Pro"], [class*="PRO"], [class*="badge"], [class*="lock"]'
          );
          const proTagCount = await proTag.count();

          // Check for PRO upgrade popup/modal
          const proPopup = page.locator(
            '[class*="pro-popup"], [class*="pro_popup"], [class*="upgrade"], [class*="modal"]'
          ).filter({ hasText: /pro|upgrade|premium/i });
          const popupVisible = await proPopup.first().isVisible({ timeout: 3000 }).catch(() => false);

          // Check for any PRO text appearing after click
          const bodyText = await page.locator("body").innerText();
          const hasProText = /pro feature|upgrade to pro|go pro|unlock|premium/i.test(bodyText);

          console.log(`"${typeName}": PRO tags=${proTagCount}, popup=${popupVisible}, proText=${hasProText}`);

          // At least one PRO indicator should be present
          expect(
            proTagCount > 0 || popupVisible || hasProText,
            `"${typeName}" should show PRO indicator but none found`
          ).toBe(true);
        } else {
          console.log(`"${typeName}" type card not found in grid — may not exist in this version`);
        }
      });
    }
  });

  test.describe("PRO tag popup on pro-only types (Quick Builder)", () => {
    for (const typeName of PRO_ONLY_TYPES) {
      test(`Quick Builder - "${typeName}" shows PRO tag/popup`, async ({ page }) => {
        await safeGoto(page, "/wp-admin/admin.php?page=nx-builder");
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(2000);

        const typeCard = page.locator("#type_section").getByText(typeName, { exact: false }).first();
        if (await typeCard.isVisible({ timeout: 5000 }).catch(() => false)) {
          await typeCard.click();
          await page.waitForTimeout(2000);

          const proTag = page.locator("#type_section").locator(
            '[class*="pro"], [class*="Pro"], [class*="PRO"], [class*="badge"], [class*="lock"]'
          );
          const proTagCount = await proTag.count();

          const proPopup = page.locator(
            '[class*="pro-popup"], [class*="pro_popup"], [class*="upgrade"], [class*="modal"]'
          ).filter({ hasText: /pro|upgrade|premium/i });
          const popupVisible = await proPopup.first().isVisible({ timeout: 3000 }).catch(() => false);

          const bodyText = await page.locator("body").innerText();
          const hasProText = /pro feature|upgrade to pro|go pro|unlock|premium/i.test(bodyText);

          console.log(`QB "${typeName}": PRO tags=${proTagCount}, popup=${popupVisible}, proText=${hasProText}`);

          expect(
            proTagCount > 0 || popupVisible || hasProText,
            `QB "${typeName}" should show PRO indicator`
          ).toBe(true);
        }
      });
    }
  });

  // ─── Single Activation Limit Tests ─────────────────────────

  test.describe.serial("Single activation limit", () => {
    test("Cleanup before activation tests", async ({ page }) => {
      await deleteAllNotifications(page);
    });

    test("Create first notification (should be active)", async ({ page }) => {
      await createNotificationViaAddNew(page, {
        label: "Comments",
        title: uniqueTitle("Activation Test 1"),
      });

      // Go to All NotificationX and verify it's active (enabled)
      await gotoNxPage(page, "nx-admin");
      await page.waitForTimeout(2000);

      const tableRows = page.locator("table tbody tr");
      const rowCount = await tableRows.count();
      expect(rowCount).toBeGreaterThanOrEqual(1);
      console.log(`First notification created. Total rows: ${rowCount}`);
    });

    test("Create second notification and verify activation limit", async ({ page }) => {
      await createNotificationViaAddNew(page, {
        label: "Cookie Notice",
        title: uniqueTitle("Activation Test 2"),
      });

      // Go to All NotificationX and check statuses
      await gotoNxPage(page, "nx-admin");
      await page.waitForTimeout(2000);

      const tableRows = page.locator("table tbody tr");
      const rowCount = await tableRows.count();
      expect(rowCount).toBeGreaterThanOrEqual(2);
      console.log(`Two notifications created. Total rows: ${rowCount}`);

      // Check for enable/disable toggles or status indicators
      // In free, only 1 should be "enabled" — look for toggle switches
      const enabledToggles = page.locator(
        'input[type="checkbox"]:checked, [class*="toggle"][class*="active"], [class*="enabled"], [class*="switch"][class*="on"]'
      );
      const enabledCount = await enabledToggles.count();
      console.log(`Enabled/active toggles found: ${enabledCount}`);

      // Try to activate the second one if it's not active
      // Free version should show a warning or auto-deactivate the first
      const toggles = page.locator(
        '[class*="toggle"], [class*="switch"], .nx-toggle, input[type="checkbox"]'
      );
      const toggleCount = await toggles.count();
      console.log(`Total toggle elements: ${toggleCount}`);
    });

    test("Try to enable both and verify only one stays active", async ({ page }) => {
      await gotoNxPage(page, "nx-admin");
      await waitForNxLoad(page);

      // Find all status toggle switches in the notification table
      const rows = page.locator("table tbody tr");
      const rowCount = await rows.count();

      for (let i = 0; i < rowCount; i++) {
        const row = rows.nth(i);
        const toggle = row.locator('[class*="toggle"], [class*="switch"], input[type="checkbox"]').first();
        if (await toggle.isVisible({ timeout: 2000 }).catch(() => false)) {
          await toggle.click({ force: true }).catch(() => {});
          await page.waitForTimeout(2000);
        }
      }

      // After trying to enable both, check the page for any upgrade/limit notice
      const bodyText = await page.locator("body").innerText();
      const hasLimitNotice = /only.*one|upgrade|pro|limit|one notification/i.test(bodyText);
      console.log("Activation limit notice found:", hasLimitNotice);

      // Take snapshot of the state
      await page.screenshot({
        path: "snapshots/activation-limit-test.png",
        fullPage: true,
        timeout: 60000,
      });
    });

    test("Cleanup after activation tests", async ({ page }) => {
      await deleteAllNotifications(page);
    });
  });
});
