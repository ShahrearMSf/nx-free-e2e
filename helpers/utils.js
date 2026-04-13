// @ts-check
import { expect } from "@playwright/test";

const DB_ERROR_TEXT = "Error establishing a database connection";
const DB_RETRY_WAIT_MS = 2 * 60 * 1000;

/**
 * Navigate to a URL with automatic retry on database connection errors.
 */
export async function safeGoto(page, url) {
  await page.goto(url, { timeout: 60000 }).catch(() => null);
  await page.waitForLoadState("domcontentloaded");

  const bodyText = await page.locator("body").innerText();
  if (bodyText.toLowerCase().includes(DB_ERROR_TEXT.toLowerCase())) {
    console.log(`DB error at ${url}. Waiting 2 min before retry...`);
    await page.waitForTimeout(DB_RETRY_WAIT_MS);
    await page.goto(url, { timeout: 60000 }).catch(() => null);
    await page.waitForLoadState("domcontentloaded");

    const retryText = await page.locator("body").innerText();
    expect(
      retryText.toLowerCase().includes(DB_ERROR_TEXT.toLowerCase()),
      `DB error persists at ${url} after retry`
    ).toBe(false);
  }
}

/**
 * Navigate to a NotificationX admin page.
 * @param {import("@playwright/test").Page} page
 * @param {string} slug - e.g. "nx-admin", "nx-settings", "nx-analytics"
 */
export async function gotoNxPage(page, slug) {
  await safeGoto(page, `/wp-admin/admin.php?page=${slug}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/**
 * Handle WordPress "Administration email verification" screen.
 */
export async function handleEmailVerification(page) {
  try {
    const correctEmailBtn = page.locator('a:has-text("correct")').first();
    const isVisible = await correctEmailBtn.isVisible({ timeout: 3000 });
    if (isVisible) {
      await correctEmailBtn.click();
      await page.waitForLoadState("domcontentloaded");
    }
  } catch {
    // Not on email verification screen
  }
}

/**
 * Wait for NX success toast/message.
 */
export async function waitForSuccess(page, text) {
  if (text) {
    const found = await page.getByText(text).first().isVisible({ timeout: 10000 }).catch(() => false);
    if (found) return;
  }

  const successIndicators = [
    page.locator('[class*="success"], [class*="Success"]').first(),
    page.locator('.Toastify__toast--success').first(),
    page.locator('[class*="toast"][class*="success"]').first(),
  ];

  for (const indicator of successIndicators) {
    if (await indicator.isVisible({ timeout: 2000 }).catch(() => false)) return;
  }

  const onDashboard = page.url().includes("nx-admin");
  if (onDashboard) return;

  await page.waitForTimeout(3000);
}

/**
 * Delete all notifications from the NX All NotificationX page.
 */
export async function deleteAllNotifications(page) {
  let maxRounds = 5;

  while (maxRounds > 0) {
    await gotoNxPage(page, "nx-admin");
    await page.waitForTimeout(2000);

    const pageSizeSelect = page.locator("select").first();
    if (await pageSizeSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      const options = await pageSizeSelect.locator("option").allTextContents();
      if (options.includes("200")) {
        await pageSizeSelect.selectOption("200");
        await page.waitForTimeout(3000);
      }
    }

    const tableRows = page.locator("table tbody tr");
    const rowCount = await tableRows.count();

    if (rowCount === 0) {
      console.log("All notifications deleted.");
      return;
    }

    console.log(`Found ${rowCount} notifications. Selecting all and deleting...`);

    const selectAll = page.locator('input[name="nx_all"]');
    if (await selectAll.isVisible({ timeout: 3000 }).catch(() => false)) {
      await selectAll.check();
      await page.waitForTimeout(500);
    }

    const bulkActionBtn = page.getByText("Bulk Action", { exact: false }).first();
    if (await bulkActionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await bulkActionBtn.click();
      await page.waitForTimeout(500);

      const deleteOption = page.getByText("Delete", { exact: true }).first();
      if (await deleteOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteOption.click();
        await page.waitForTimeout(500);
      }
    }

    const applyBtn = page.getByRole("button", { name: /Apply/i }).first();
    if (await applyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await applyBtn.click();
      await page.waitForTimeout(3000);
    }

    const confirmBtn = page.getByRole("button", { name: "Yes, Delete It" });
    if (await confirmBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await confirmBtn.click();
      await page.waitForTimeout(3000);
    }

    maxRounds--;
  }
}

/**
 * Take a named screenshot.
 */
export async function takeSnapshot(page, name) {
  const safeName = name.replace(/[^a-zA-Z0-9-_]/g, "_");
  await page.screenshot({
    path: `snapshots/${safeName}.png`,
    fullPage: true,
    timeout: 60000,
  });
}

/**
 * Generate a unique title for test notifications.
 */
export function uniqueTitle(prefix = "Test NX") {
  return `${prefix} ${Date.now().toString(36)}`;
}

/**
 * Visit the frontend site.
 */
export async function goToFrontend(page) {
  await safeGoto(page, "/");
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);
}

/**
 * Wait for NX page to fully load.
 */
export async function waitForNxLoad(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
}

/**
 * Navigate through Add New wizard, set behaviour values, and publish.
 * Reusable across test specs.
 */
export async function createNotificationViaAddNew(page, { label, subSource, title }) {
  await gotoNxPage(page, "nx-admin");
  await page.locator("div").filter({ hasText: /^Add New$/ }).locator("a").click();
  await page.waitForTimeout(2000);

  // Select type from grid
  const typeCard = page.locator("#type_section").getByText(label, { exact: false }).first();
  await expect(typeCard).toBeVisible({ timeout: 10000 });
  await typeCard.click();
  await page.waitForTimeout(1000);

  // Sub-source if needed
  if (subSource) {
    const sourceTab = page.locator("li").filter({ hasText: /^Source$/ });
    if (await sourceTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await sourceTab.click();
      await page.waitForTimeout(500);
    }
    await page.locator("#source_section").getByText(subSource, { exact: true }).click();
    await page.waitForTimeout(500);
  }

  // Fill title
  const titleInput = page.getByPlaceholder("NotificationX Title");
  if (await titleInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await titleInput.fill(title || uniqueTitle(`AddNew ${label}`));
  }

  // Check for PRO upgrade popup (SweetAlert) — dismiss and fail early
  const proPopup = page.locator('.swal2-container');
  if (await proPopup.isVisible({ timeout: 2000 }).catch(() => false)) {
    const closeBtn = page.locator('.swal2-container button:has-text("Close")').first();
    if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await closeBtn.click();
      await page.waitForTimeout(500);
    }
    throw new Error(`"${label}" is a PRO-only feature — cannot create in free version`);
  }

  // Click Next until Publish
  for (let step = 0; step < 8; step++) {
    // Check for PRO popup after each step
    if (await proPopup.isVisible({ timeout: 500 }).catch(() => false)) {
      const closeBtn = page.locator('.swal2-container button:has-text("Close")').first();
      if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) await closeBtn.click();
      throw new Error(`"${label}" hit PRO wall during wizard`);
    }

    const publishBtn = page.getByRole("button", { name: "Publish" });
    if (await publishBtn.isVisible({ timeout: 2000 }).catch(() => false)) break;

    const nextBtn = page.getByRole("button", { name: "Next" });
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click();
      await page.waitForTimeout(1500);
    } else {
      break;
    }
  }

  // Set Display The Last and Display From The Last to 2000
  const numberInputs = page.locator('input[type="number"]');
  const inputCount = await numberInputs.count();
  for (let i = 0; i < Math.min(inputCount, 2); i++) {
    const input = numberInputs.nth(i);
    if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
      await input.fill("2000");
    }
  }

  // Publish
  const publishBtn = page.getByRole("button", { name: "Publish" });
  if (await publishBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await publishBtn.click();
    await page.waitForTimeout(3000);
    await waitForSuccess(page, "Successfully Created");
  }
}

/**
 * Create a notification via Quick Builder.
 */
export async function createNotificationViaQuickBuilder(page, { label }) {
  await safeGoto(page, "/wp-admin/admin.php?page=nx-builder");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  const typeCard = page.locator("#type_section").getByText(label, { exact: false }).first();
  await typeCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await expect(typeCard).toBeVisible({ timeout: 10000 });
  await typeCard.click();
  await page.waitForTimeout(1000);

  for (let step = 0; step < 5; step++) {
    const publishBtn = page.getByRole("button", { name: /Publish|Create|Finalize/i }).first();
    if (await publishBtn.isVisible({ timeout: 2000 }).catch(() => false)) break;

    const nextBtn = page.getByRole("button", { name: "Next" }).first();
    if (await nextBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nextBtn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await nextBtn.click({ force: true });
      await page.waitForTimeout(1500);
    } else {
      break;
    }
  }

  // Set behaviour values
  const numberInputs = page.locator('input[type="number"]');
  const inputCount = await numberInputs.count();
  for (let i = 0; i < Math.min(inputCount, 2); i++) {
    const input = numberInputs.nth(i);
    if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
      await input.fill("2000");
    }
  }

  const publishBtn = page.getByRole("button", { name: /Publish|Create|Finalize|Save/i }).first();
  if (await publishBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await publishBtn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await publishBtn.click({ force: true });
    await page.waitForTimeout(3000);
    await waitForSuccess(page, "Successfully Created");
  }
}
