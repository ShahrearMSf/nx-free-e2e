// @ts-check
import { test, expect } from "@playwright/test";
import {
  handleEmailVerification,
  deleteAllNotifications,
  createNotificationViaQuickBuilder,
} from "../helpers/utils.js";

/**
 * NotificationX Free: Create free notification types via Quick Builder.
 */

const FREE_NOTIFICATION_TYPES = [
  { label: "WooCommerce", name: "WooCommerce" },
  { label: "Comments", name: "Comments" },
  { label: "Cookie Notice", name: "Cookie Notice" },
  { label: "Notification Bar", name: "Notification Bar" },
];

test.describe.serial("2 - Create Free Notification Types via Quick Builder", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  for (const nx of FREE_NOTIFICATION_TYPES) {
    test(`Quick Builder - ${nx.name}`, async ({ page }) => {
      await createNotificationViaQuickBuilder(page, { label: nx.label });
    });
  }

  test("Delete all notifications after Quick Builder tests", async ({ page }) => {
    await deleteAllNotifications(page);
  });
});
