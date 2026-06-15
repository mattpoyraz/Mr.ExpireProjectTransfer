import cron from "node-cron";
import { db } from "@workspace/db";
import { products, categories, notificationSettings, notificationLogs } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { differenceInDays, parseISO } from "date-fns";
import { sendEmail, buildExpiryEmailHtml } from "./email";
import { logger } from "./logger";

interface ProductWithStatus {
  name: string;
  barcode: string | null;
  expiryDate: string;
  daysUntilExpiry: number;
  shelfLocation: string | null;
  storeOrWarehouse: string | null;
  status: string;
  id: number;
}

function getStatus(expiryDate: string): { status: string; daysUntilExpiry: number } {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const expiry = parseISO(expiryDate); expiry.setHours(0, 0, 0, 0);
  const days = differenceInDays(expiry, today);
  let status: string;
  if (days < 0) status = "expired";
  else if (days <= 7) status = "warning_7";
  else if (days <= 14) status = "warning_14";
  else if (days <= 30) status = "warning_30";
  else status = "safe";
  return { status, daysUntilExpiry: days };
}

type AlertType = "days_60" | "days_30" | "days_14" | "days_7" | "expired";

function getAlertTypeForProduct(daysUntilExpiry: number): AlertType | null {
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry <= 7) return "days_7";
  if (daysUntilExpiry <= 14) return "days_14";
  if (daysUntilExpiry <= 30) return "days_30";
  if (daysUntilExpiry <= 60) return "days_60";
  return null;
}

function settingAllowsAlert(setting: typeof notificationSettings.$inferSelect, alertType: AlertType): boolean {
  const map: Record<AlertType, boolean> = {
    days_60: setting.alertDays60,
    days_30: setting.alertDays30,
    days_14: setting.alertDays14,
    days_7: setting.alertDays7,
    expired: setting.alertExpired,
  };
  return map[alertType] ?? false;
}

async function alreadySentToday(productId: number, alertType: string, email: string): Promise<boolean> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const logs = await db
    .select()
    .from(notificationLogs)
    .where(
      and(
        eq(notificationLogs.productId, productId),
        eq(notificationLogs.alertType, alertType),
        eq(notificationLogs.email, email),
      )
    );

  return logs.some((l) => {
    const sentDate = new Date(l.sentAt);
    return sentDate >= today && sentDate < tomorrow;
  });
}

export async function runNotificationCheck() {
  logger.info("Running expiry notification check...");

  try {
    const allProducts = await db.select().from(products);
    const activeSettings = await db
      .select()
      .from(notificationSettings)
      .where(eq(notificationSettings.active, true));

    if (!activeSettings.length) {
      logger.info("No active notification settings — skipping");
      return;
    }

    // Build list of products that need alerts
    const atRisk: ProductWithStatus[] = allProducts
      .map((p) => {
        const { status, daysUntilExpiry } = getStatus(p.expiryDate);
        return {
          id: p.id,
          name: p.name,
          barcode: p.barcode,
          expiryDate: p.expiryDate,
          daysUntilExpiry,
          shelfLocation: p.shelfLocation,
          storeOrWarehouse: p.storeOrWarehouse,
          status,
        };
      })
      .filter((p) => getAlertTypeForProduct(p.daysUntilExpiry) !== null);

    if (!atRisk.length) {
      logger.info("No at-risk products found");
      return;
    }

    // For each recipient, collect products they should be notified about
    for (const setting of activeSettings) {
      const toNotify: ProductWithStatus[] = [];

      for (const product of atRisk) {
        const alertType = getAlertTypeForProduct(product.daysUntilExpiry);
        if (!alertType) continue;
        if (!settingAllowsAlert(setting, alertType)) continue;

        const alreadySent = await alreadySentToday(product.id, alertType, setting.email);
        if (alreadySent) continue;

        toNotify.push(product);
      }

      if (!toNotify.length) {
        logger.info(`No new alerts for ${setting.email}`);
        continue;
      }

      // Group by severity for subject line
      const expiredCount = toNotify.filter((p) => p.status === "expired").length;
      const urgentCount = toNotify.filter((p) => p.status === "warning_7").length;

      const subject = expiredCount > 0
        ? `ACIL: ${expiredCount} ürünün süresi geçti — Son Kullanma Takip`
        : urgentCount > 0
        ? `UYARI: ${urgentCount} ürün 7 gün içinde bitiyor — Son Kullanma Takip`
        : `Bildirim: ${toNotify.length} ürün dikkat gerektiriyor — Son Kullanma Takip`;

      const html = buildExpiryEmailHtml(toNotify);
      const sent = await sendEmail({ to: setting.email, subject, html });

      if (sent) {
        // Log sent notifications
        for (const product of toNotify) {
          const alertType = getAlertTypeForProduct(product.daysUntilExpiry)!;
          await db.insert(notificationLogs).values({
            productId: product.id,
            alertType,
            email: setting.email,
          });
        }
        logger.info(`Sent alert email to ${setting.email} for ${toNotify.length} products`);
      }
    }
  } catch (err) {
    logger.error({ err }, "Error during notification check");
  }
}

export function startCronJobs() {
  // Run every day at 08:00
  cron.schedule("0 8 * * *", runNotificationCheck, {
    timezone: "Europe/Istanbul",
  });

  logger.info("Cron jobs started — daily notification check at 08:00 Istanbul time");
}
