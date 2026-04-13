// @ts-check
import { chromium } from "@playwright/test";
import { config } from "dotenv";

config();

const BASE_URL = process.env.BASE_URL || "http://localhost:10043";
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "admin";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(60000);

  // Login
  console.log("Logging in...");
  await page.goto(`${BASE_URL}/wp-login.php`);
  await page.waitForLoadState("domcontentloaded");
  await page.getByLabel("Username or Email Address").fill(ADMIN_USER);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await page.getByRole("button", { name: "Log In" }).click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  // Handle email verification
  const correctEmailBtn = page.locator('a:has-text("correct")').first();
  if (await correctEmailBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await correctEmailBtn.click();
    await page.waitForLoadState("domcontentloaded");
  }
  console.log("Logged in!");

  // Check current plugins status
  console.log("\n--- Checking installed plugins ---");
  await page.goto(`${BASE_URL}/wp-admin/plugins.php`, { timeout: 60000 });
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  const pageText = await page.locator("body").innerText();
  const nxInstalled = pageText.includes("NotificationX");
  const wooInstalled = pageText.includes("WooCommerce");
  console.log("NotificationX installed:", nxInstalled);
  console.log("WooCommerce installed:", wooInstalled);

  // Install NotificationX if not present
  if (!nxInstalled) {
    console.log("\n--- Installing NotificationX ---");
    await page.goto(`${BASE_URL}/wp-admin/plugin-install.php?s=notificationx&tab=search&type=term`, { timeout: 120000 });
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(5000);

    const installBtn = page.locator('a.install-now').filter({ hasText: /Install Now/i }).first();
    if (await installBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
      await installBtn.click();
      console.log("Installing...");
      // Wait for Activate button
      await page.locator('a:has-text("Activate")').first().waitFor({ state: "visible", timeout: 120000 });
      await page.locator('a:has-text("Activate")').first().click();
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(3000);
      console.log("NotificationX activated!");
    }
  } else {
    // Check if it needs activation
    const nxRow = page.locator('tr[data-slug="notificationx"]');
    const nxActivate = nxRow.locator('a:has-text("Activate")').first();
    if (await nxActivate.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nxActivate.click();
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(3000);
      console.log("NotificationX activated!");
    } else {
      console.log("NotificationX already active.");
    }
  }

  // Install WooCommerce if not present
  if (!wooInstalled) {
    console.log("\n--- Installing WooCommerce ---");
    await page.goto(`${BASE_URL}/wp-admin/plugin-install.php?s=woocommerce&tab=search&type=term`, { timeout: 120000 });
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(8000);

    const installBtn = page.locator('a.install-now').filter({ hasText: /Install Now/i }).first();
    if (await installBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
      await installBtn.click();
      console.log("Installing WooCommerce (this takes a while)...");
      await page.locator('a:has-text("Activate")').first().waitFor({ state: "visible", timeout: 120000 });
      await page.locator('a:has-text("Activate")').first().click();
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(5000);
      console.log("WooCommerce activated!");
    }
  } else {
    const wooRow = page.locator('tr[data-slug="woocommerce"]');
    const wooActivate = wooRow.locator('a:has-text("Activate")').first();
    if (await wooActivate.isVisible({ timeout: 3000 }).catch(() => false)) {
      await wooActivate.click();
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(3000);
      console.log("WooCommerce activated!");
    } else {
      console.log("WooCommerce already active.");
    }
  }

  // Final verification
  console.log("\n--- Final plugin status ---");
  await page.goto(`${BASE_URL}/wp-admin/plugins.php`, { timeout: 60000 });
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  const activeRows = page.locator("tr.active .plugin-title strong");
  const count = await activeRows.count();
  for (let i = 0; i < count; i++) {
    const name = await activeRows.nth(i).innerText();
    console.log(`  Active: ${name}`);
  }

  // Verify NX admin is accessible
  console.log("\n--- Verifying NX admin access ---");
  await page.goto(`${BASE_URL}/wp-admin/admin.php?page=nx-admin`, { timeout: 60000 });
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(3000);
  const bodyText = await page.locator("body").innerText();
  if (bodyText.includes("not allowed")) {
    console.log("ERROR: NX admin not accessible!");
  } else {
    console.log("NX admin page accessible!");
  }

  await browser.close();
  console.log("\nDone!");
})();
