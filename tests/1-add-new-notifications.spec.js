// @ts-check
import { test, expect } from "@playwright/test";
import {
  handleEmailVerification,
  deleteAllNotifications,
  createNotificationViaAddNew,
  uniqueTitle,
} from "../helpers/utils.js";

/**
 * NotificationX Free + WooCommerce: Create notification types via Add New wizard.
 *
 * FREE types available (no pro tag):
 * - WooCommerce (Sales), Comments, Cookie Notice, Notification Bar,
 *   Custom Notification, Flashing Tab
 *
 * Types that show PRO tag on click (tested separately in spec 5):
 * - Reviews, eLearning, Contact Form, Download Stats, Discount Alert,
 *   Donations, Growth Alert, Video, Email Subscription, Page Analytics,
 *   Announcement, Sales Notification (non-Woo)
 */

const FREE_NOTIFICATION_TYPES = [
  { label: "WooCommerce", subSource: null, name: "WooCommerce Sales" },
  { label: "Comments", subSource: null, name: "Comments" },
  { label: "Cookie Notice", subSource: null, name: "Cookie Notice" },
  { label: "Notification Bar", subSource: null, name: "Notification Bar" },
];

test.describe.serial("1 - Create Free Notification Types via Add New", () => {
  test.beforeEach(async ({ page }) => {
    await handleEmailVerification(page);
  });

  test("Cleanup existing notifications before starting", async ({ page }) => {
    await deleteAllNotifications(page);
  });

  for (const nx of FREE_NOTIFICATION_TYPES) {
    test(`Add New - ${nx.name}`, async ({ page }) => {
      await createNotificationViaAddNew(page, {
        label: nx.label,
        subSource: nx.subSource,
        title: uniqueTitle(`AddNew ${nx.name}`),
      });
    });
  }

  test("Delete all notifications after Add New tests", async ({ page }) => {
    await deleteAllNotifications(page);
  });
});
