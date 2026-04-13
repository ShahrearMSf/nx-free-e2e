// @ts-check
import { test, expect } from "@playwright/test";
import {
  gotoNxPage,
  handleEmailVerification,
  deleteAllNotifications,
  createNotificationViaAddNew,
  waitForNxLoad,
  uniqueTitle,
  takeSnapshot,
} from "../helpers/utils.js";

/**
 * NotificationX Free: Delete notification tests.
 *
 * Tests:
 * - Delete a single notification via row action
 * - Bulk delete multiple notifications via Bulk Action
 * - Verify empty state after all deletions
 * - Delete with confirmation dialog
 */

test.describe.serial("6 - Delete Notification Tests", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  // ─── Setup: Create test notifications ──────────────────────

  test("Cleanup and create test notifications", async ({ page }) => {
    await deleteAllNotifications(page);

    // Create 3 notifications for delete testing (free types only)
    await createNotificationViaAddNew(page, {
      label: "Comments",
      title: uniqueTitle("Delete Test 1"),
    });
    await createNotificationViaAddNew(page, {
      label: "Cookie Notice",
      title: uniqueTitle("Delete Test 2"),
    });
    await createNotificationViaAddNew(page, {
      label: "Notification Bar",
      title: uniqueTitle("Delete Test 3"),
    });

    // Verify all 3 exist
    await gotoNxPage(page, "nx-admin");
    await page.waitForTimeout(2000);
    const rows = page.locator("table tbody tr");
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(3);
    console.log(`Created ${count} notifications for delete testing`);
    await takeSnapshot(page, "delete-test-setup");
  });

  // ─── Single Delete via Row Action ──────────────────────────

  test("Delete single notification via row action icon", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const rowsBefore = page.locator("table tbody tr");
    const countBefore = await rowsBefore.count();
    console.log(`Notifications before single delete: ${countBefore}`);

    // Find the delete icon/button in the first row's action column
    const firstRow = rowsBefore.first();
    const deleteIcon = firstRow.locator(
      '[class*="delete"], [title*="Delete"], button:has-text("Delete"), [class*="trash"], svg[class*="delete"]'
    ).first();

    if (await deleteIcon.isVisible({ timeout: 5000 }).catch(() => false)) {
      await deleteIcon.click();
      await page.waitForTimeout(2000);

      // Handle confirmation dialog if it appears
      const confirmBtn = page.getByRole("button", { name: /Yes|Delete|Confirm/i }).first();
      if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await confirmBtn.click();
        await page.waitForTimeout(3000);
      }

      // Verify count decreased
      await gotoNxPage(page, "nx-admin");
      await page.waitForTimeout(2000);
      const countAfter = await page.locator("table tbody tr").count();
      console.log(`Notifications after single delete: ${countAfter}`);
      expect(countAfter).toBeLessThan(countBefore);
      await takeSnapshot(page, "after-single-delete");
    } else {
      // Try hovering first to reveal action icons
      await firstRow.hover();
      await page.waitForTimeout(1000);

      const hoverDeleteIcon = firstRow.locator(
        '[class*="delete"], [title*="Delete"], [class*="trash"]'
      ).first();
      if (await hoverDeleteIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
        await hoverDeleteIcon.click();
        await page.waitForTimeout(2000);

        const confirmBtn = page.getByRole("button", { name: /Yes|Delete|Confirm/i }).first();
        if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmBtn.click();
          await page.waitForTimeout(3000);
        }
      }
    }
  });

  // ─── Bulk Delete via Bulk Action ───────────────────────────

  test("Bulk delete remaining notifications", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const rowsBefore = page.locator("table tbody tr");
    const countBefore = await rowsBefore.count();
    console.log(`Notifications before bulk delete: ${countBefore}`);

    if (countBefore === 0) {
      console.log("No notifications to bulk delete");
      return;
    }

    // Select all with header checkbox
    const selectAll = page.locator('input[name="nx_all"]');
    if (await selectAll.isVisible({ timeout: 3000 }).catch(() => false)) {
      await selectAll.check();
      await page.waitForTimeout(500);
    }

    // Open Bulk Action dropdown
    const bulkActionBtn = page.getByText("Bulk Action", { exact: false }).first();
    if (await bulkActionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await bulkActionBtn.click();
      await page.waitForTimeout(500);

      // Click Delete option
      const deleteOption = page.getByText("Delete", { exact: true }).first();
      if (await deleteOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteOption.click();
        await page.waitForTimeout(500);
      }
    }

    // Click Apply
    const applyBtn = page.getByRole("button", { name: /Apply/i }).first();
    if (await applyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await applyBtn.click();
      await page.waitForTimeout(3000);
    }

    // Confirm deletion
    const confirmBtn = page.getByRole("button", { name: "Yes, Delete It" });
    if (await confirmBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await confirmBtn.click();
      await page.waitForTimeout(3000);
    }

    // Verify all deleted
    await gotoNxPage(page, "nx-admin");
    await page.waitForTimeout(2000);
    const countAfter = await page.locator("table tbody tr").count();
    console.log(`Notifications after bulk delete: ${countAfter}`);
    expect(countAfter).toBe(0);
    await takeSnapshot(page, "after-bulk-delete");
  });

  // ─── Verify Empty State ────────────────────────────────────

  test("Verify empty state after all deletions", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const tableRows = page.locator("table tbody tr");
    const rowCount = await tableRows.count();
    expect(rowCount).toBe(0);

    // Check for empty state message or illustration
    const bodyText = await page.locator("body").innerText();
    const hasEmptyIndicator = /no notification|empty|get started|create your first/i.test(bodyText);
    console.log("Empty state indicator:", hasEmptyIndicator);

    await takeSnapshot(page, "empty-state-after-delete");
  });
});
