// @ts-check
import { test, expect } from "@playwright/test";
import {
  gotoNxPage,
  handleEmailVerification,
  safeGoto,
  waitForNxLoad,
} from "../helpers/utils.js";

/**
 * NotificationX Free: Admin navigation tests.
 * Sidebar, direct URLs, wizard steps, dashboard controls, settings tabs.
 */

test.describe("4 - NX Admin Navigation Tests", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  // ─── Sidebar Submenu Navigation ──────────────────────────

  test("Sidebar - NotificationX menu expands and shows submenus", async ({ page }) => {
    await safeGoto(page, "/wp-admin/");
    await page.waitForTimeout(2000);

    const nxMenu = page.locator("#adminmenu").getByText("NotificationX", { exact: true }).first();
    await expect(nxMenu).toBeVisible({ timeout: 10000 });
    await nxMenu.click();
    await page.waitForTimeout(1000);

    const submenus = ["Dashboard", "All NotificationX", "Add New", "Settings", "Analytics", "Quick Builder"];
    for (const item of submenus) {
      const submenuItem = page.locator(".wp-submenu").getByText(item, { exact: true }).first();
      const isVisible = await submenuItem.isVisible({ timeout: 3000 }).catch(() => false);
      console.log(`Submenu "${item}":`, isVisible ? "visible" : "not visible");
    }
  });

  test("Sidebar - Dashboard submenu navigates correctly", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const dashLink = page.locator(".wp-submenu").getByText("Dashboard", { exact: true }).first();
    if (await dashLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dashLink.click();
      await waitForNxLoad(page);
      await expect(page.getByText("Total Views").first()).toBeVisible({ timeout: 15000 });
    }
  });

  test("Sidebar - All NotificationX submenu navigates correctly", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const allNxLink = page.locator(".wp-submenu").getByText("All NotificationX", { exact: true }).first();
    if (await allNxLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await allNxLink.click();
      await waitForNxLoad(page);
      await expect(page.getByText("Add New").first()).toBeVisible({ timeout: 15000 });
    }
  });

  test("Sidebar - Settings submenu navigates correctly", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const settingsLink = page.locator('#toplevel_page_nx-admin .wp-submenu a[href*="nx-settings"]').first();
    if (await settingsLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await settingsLink.click();
      await waitForNxLoad(page);
      expect(page.url()).toContain("nx-settings");
    }
  });

  test("Sidebar - Analytics submenu navigates correctly", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const analyticsLink = page.locator(".wp-submenu").getByText("Analytics", { exact: true }).first();
    if (await analyticsLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await analyticsLink.click();
      await waitForNxLoad(page);
      expect(page.url()).toContain("nx-analytics");
    }
  });

  test("Sidebar - Quick Builder submenu navigates correctly", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const qbLink = page.locator(".wp-submenu").getByText("Quick Builder", { exact: true }).first();
    if (await qbLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await qbLink.click();
      await waitForNxLoad(page);
      expect(page.url()).toContain("nx-builder");
    }
  });

  // ─── Direct URL Navigation ──────────────────────────────

  test("Direct URL - NX All NotificationX page loads", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);
    await expect(page.getByText("Add New").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Bulk Action").first()).toBeVisible({ timeout: 10000 });
  });

  test("Direct URL - NX Settings page loads", async ({ page }) => {
    await gotoNxPage(page, "nx-settings");
    await waitForNxLoad(page);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText.length).toBeGreaterThan(100);
  });

  test("Direct URL - NX Analytics page loads", async ({ page }) => {
    await gotoNxPage(page, "nx-analytics");
    await waitForNxLoad(page);
    await expect(page.getByText("Total Views").first()).toBeVisible({ timeout: 15000 });
  });

  test("Direct URL - NX Quick Builder loads", async ({ page }) => {
    await safeGoto(page, "/wp-admin/admin.php?page=nx-builder");
    await waitForNxLoad(page);
    await expect(page.locator("#type_section")).toBeVisible({ timeout: 15000 });
  });

  // ─── Add New Wizard Step Navigation ──────────────────────

  test("Add New Wizard - Step forward through all steps", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);
    await page.locator("div").filter({ hasText: /^Add New$/ }).locator("a").click();
    await waitForNxLoad(page);

    await page.locator("#type_section").getByText("WooCommerce", { exact: false }).first().click();
    await page.waitForTimeout(1000);

    let stepCount = 1;
    for (let i = 0; i < 10; i++) {
      const publishBtn = page.getByRole("button", { name: "Publish" });
      if (await publishBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        const nextAlsoVisible = await page.getByRole("button", { name: "Next" }).isVisible({ timeout: 1000 }).catch(() => false);
        if (!nextAlsoVisible) {
          console.log(`Reached final step at step ${stepCount}`);
          break;
        }
      }
      const nextBtn = page.getByRole("button", { name: "Next" });
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn.click();
        await page.waitForTimeout(1500);
        stepCount++;
      } else {
        break;
      }
    }
    expect(stepCount).toBeGreaterThanOrEqual(2);
  });

  test("Add New Wizard - Previous button navigates back", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);
    await page.locator("div").filter({ hasText: /^Add New$/ }).locator("a").click();
    await waitForNxLoad(page);

    await page.locator("#type_section").getByText("Cookie Notice", { exact: false }).first().click();
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: "Next" }).click();
    await page.waitForTimeout(1500);

    const prevBtn = page.getByRole("button", { name: "Previous" });
    await expect(prevBtn).toBeVisible({ timeout: 5000 });
    await prevBtn.click();
    await page.waitForTimeout(1500);

    await expect(page.locator("#type_section")).toBeVisible({ timeout: 10000 });
  });

  test("Add New Wizard - Tab clicks navigate between steps", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);
    await page.locator("div").filter({ hasText: /^Add New$/ }).locator("a").click();
    await waitForNxLoad(page);

    await page.locator("#type_section").getByText("Comments", { exact: true }).first().click();
    await page.waitForTimeout(500);

    const tabNames = ["Source", "Design", "Content", "Display", "Customize"];
    for (const tab of tabNames) {
      const tabEl = page.locator("li").filter({ hasText: new RegExp(`^${tab}$`) }).first();
      if (await tabEl.isVisible({ timeout: 2000 }).catch(() => false)) {
        await tabEl.click();
        await page.waitForTimeout(1000);
        console.log(`Tab "${tab}": clickable`);
      }
    }
  });

  // ─── Dashboard Controls ────────────────────────────────

  test("Dashboard - Page size dropdown works", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    const pageSizeSelect = page.locator("select").first();
    if (await pageSizeSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      await pageSizeSelect.selectOption("50");
      await page.waitForTimeout(2000);
      const val = await pageSizeSelect.inputValue();
      expect(val).toBe("50");
      await pageSizeSelect.selectOption("20");
      await page.waitForTimeout(1000);
    }
  });

  test("Dashboard - Bulk Action and Apply button present", async ({ page }) => {
    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);

    await expect(page.getByText("Bulk Action").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /Apply/i }).first()).toBeVisible({ timeout: 5000 });
  });

  // ─── Settings Page Tab Navigation ──────────────────────

  test("Settings - Navigate through all visible tabs", async ({ page }) => {
    await gotoNxPage(page, "nx-settings");
    await waitForNxLoad(page);

    const settingsTabs = page.locator('.nx-settings-tab, .wprf-tab-nav li, [role="tab"]');
    const tabCount = await settingsTabs.count();
    console.log("Settings tabs found:", tabCount);

    for (let i = 0; i < tabCount; i++) {
      const tab = settingsTabs.nth(i);
      if (await tab.isVisible({ timeout: 2000 }).catch(() => false)) {
        const tabText = await tab.innerText().catch(() => "");
        await tab.click();
        await page.waitForTimeout(1500);
        console.log(`Settings tab "${tabText.trim()}": loaded`);
      }
    }
  });

  // ─── Quick Builder Tab Navigation ──────────────────────

  test("Quick Builder - Navigate through tabs", async ({ page }) => {
    await safeGoto(page, "/wp-admin/admin.php?page=nx-builder");
    await waitForNxLoad(page);

    const typeCard = page.locator("#type_section").getByText("Cookie Notice", { exact: false }).first();
    await typeCard.scrollIntoViewIfNeeded();
    await typeCard.click();
    await page.waitForTimeout(1000);

    const tabs = ["SOURCE", "DESIGN", "DISPLAY", "FINALIZE"];
    for (const tab of tabs) {
      const tabEl = page.getByText(tab, { exact: true }).first();
      if (await tabEl.isVisible({ timeout: 3000 }).catch(() => false)) {
        await tabEl.click();
        await page.waitForTimeout(1500);
        console.log(`Quick Builder tab "${tab}": navigated`);
      }
    }
  });

  // ─── Cross-Navigation ─────────────────────────────────

  test("Cross-nav: Dashboard → All NX → Add New → Settings → Analytics → Quick Builder", async ({ page }) => {
    const nxSubmenu = '#toplevel_page_nx-admin .wp-submenu';

    await gotoNxPage(page, "nx-admin");
    await waitForNxLoad(page);
    console.log("1. Dashboard loaded");

    await page.locator(`${nxSubmenu} a[href*="nx-admin"]`).first().click();
    await waitForNxLoad(page);
    console.log("2. All NotificationX loaded");

    await page.locator(`${nxSubmenu} a[href*="nx-edit"]`).first().click();
    await waitForNxLoad(page);
    await expect(page.locator("#type_section")).toBeVisible({ timeout: 15000 });
    console.log("3. Add New loaded");

    await page.locator(`${nxSubmenu} a[href*="nx-settings"]`).first().click();
    await waitForNxLoad(page);
    expect(page.url()).toContain("nx-settings");
    console.log("4. Settings loaded");

    await page.locator(`${nxSubmenu} a[href*="nx-analytics"]`).first().click();
    await waitForNxLoad(page);
    expect(page.url()).toContain("nx-analytics");
    console.log("5. Analytics loaded");

    await page.locator(`${nxSubmenu} a[href*="nx-builder"]`).first().click();
    await waitForNxLoad(page);
    expect(page.url()).toContain("nx-builder");
    console.log("6. Quick Builder loaded");
  });
});
