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
  await page.goto(`${BASE_URL}/wp-login.php`);
  await page.waitForLoadState("domcontentloaded");
  await page.getByLabel("Username or Email Address").fill(ADMIN_USER);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASS);
  await page.getByRole("button", { name: "Log In" }).click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  const correctEmailBtn = page.locator('a:has-text("correct")').first();
  if (await correctEmailBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await correctEmailBtn.click();
    await page.waitForLoadState("domcontentloaded");
  }

  // Go to plugins page
  await page.goto(`${BASE_URL}/wp-admin/plugins.php`);
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  // Activate NotificationX if not active
  const nxRow = page.locator('tr[data-slug="notificationx"]');
  if (await nxRow.count() > 0) {
    const isActive = await nxRow.evaluate(el => el.classList.contains('active'));
    if (!isActive) {
      console.log("Activating NotificationX...");
      const activateLink = nxRow.locator('a:has-text("Activate")').first();
      await activateLink.click();
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(3000);
      console.log("NotificationX activated!");
    } else {
      console.log("NotificationX already active.");
    }
  } else {
    console.log("NotificationX not installed!");
  }

  // Final status
  console.log("\n--- Active plugins ---");
  await page.goto(`${BASE_URL}/wp-admin/plugins.php`);
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  const activeRows = page.locator("tr.active .plugin-title strong");
  const count = await activeRows.count();
  for (let i = 0; i < count; i++) {
    console.log(`  ${await activeRows.nth(i).innerText()}`);
  }

  // Test NX admin
  await page.goto(`${BASE_URL}/wp-admin/admin.php?page=nx-admin`);
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(3000);
  const body = await page.locator("body").innerText();
  console.log("\nNX admin accessible:", !body.includes("not allowed"));

  await browser.close();
})();
