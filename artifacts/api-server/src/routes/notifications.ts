import { Router } from "express";
import { db } from "@workspace/db";
import { notificationSettings, notificationLogs, products, categories } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { differenceInDays, parseISO } from "date-fns";
import { sendEmail, buildExpiryEmailHtml } from "../lib/email";

const router = Router();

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

// GET /notifications/settings
router.get("/notifications/settings", async (req, res) => {
  try {
    const rows = await db.select().from(notificationSettings).orderBy(notificationSettings.createdAt);
    res.json(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /notifications/settings
router.post("/notifications/settings", async (req, res) => {
  try {
    const { email, alertDays60, alertDays30, alertDays14, alertDays7, alertExpired } = req.body;
    if (!email) return res.status(400).json({ error: "E-posta zorunludur" });

    const [setting] = await db.insert(notificationSettings).values({
      email,
      active: true,
      alertDays60: alertDays60 !== false,
      alertDays30: alertDays30 !== false,
      alertDays14: alertDays14 !== false,
      alertDays7: alertDays7 !== false,
      alertExpired: alertExpired !== false,
    }).returning();

    res.status(201).json({ ...setting, createdAt: setting.createdAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PATCH /notifications/settings/:id
router.patch("/notifications/settings/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { email, active, alertDays60, alertDays30, alertDays14, alertDays7, alertExpired } = req.body;
    const updates: Record<string, any> = {};
    if (email !== undefined) updates.email = email;
    if (active !== undefined) updates.active = active;
    if (alertDays60 !== undefined) updates.alertDays60 = alertDays60;
    if (alertDays30 !== undefined) updates.alertDays30 = alertDays30;
    if (alertDays14 !== undefined) updates.alertDays14 = alertDays14;
    if (alertDays7 !== undefined) updates.alertDays7 = alertDays7;
    if (alertExpired !== undefined) updates.alertExpired = alertExpired;

    const [updated] = await db.update(notificationSettings).set(updates).where(eq(notificationSettings.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Ayar bulunamadı" });
    res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /notifications/settings/:id
router.delete("/notifications/settings/:id", async (req, res) => {
  try {
    await db.delete(notificationSettings).where(eq(notificationSettings.id, Number(req.params.id)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /notifications/logs
router.get("/notifications/logs", async (req, res) => {
  try {
    const rows = await db
      .select({ log: notificationLogs, productName: products.name })
      .from(notificationLogs)
      .leftJoin(products, eq(notificationLogs.productId, products.id))
      .orderBy(desc(notificationLogs.sentAt))
      .limit(100);
    res.json(rows.map((r) => ({
      id: r.log.id,
      productId: r.log.productId,
      productName: r.productName,
      alertType: r.log.alertType,
      email: r.log.email,
      sentAt: r.log.sentAt.toISOString(),
    })));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /notifications/send-test
router.post("/notifications/send-test", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "E-posta zorunludur" });

    const smtpConfigured = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    if (!smtpConfigured) {
      return res.status(400).json({ error: "SMTP yapılandırılmamış. Lütfen önce SMTP ayarlarını ekleyin." });
    }

    const html = buildExpiryEmailHtml([{
      name: "Test Ürünü",
      barcode: "8690000001",
      expiryDate: new Date().toISOString().split("T")[0],
      daysUntilExpiry: 0,
      shelfLocation: "A-01",
      storeOrWarehouse: "Mağaza",
      status: "warning_7",
    }]);

    const sent = await sendEmail({
      to: email,
      subject: "Son Kullanma Takip — Test E-postası",
      html,
    });

    if (sent) {
      res.json({ success: true, message: "Test e-postası gönderildi" });
    } else {
      res.status(500).json({ error: "E-posta gönderilemedi. SMTP ayarlarını kontrol edin." });
    }
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /notifications/smtp-status
router.get("/notifications/smtp-status", async (req, res) => {
  const configured = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  res.json({
    configured,
    host: process.env.SMTP_HOST || null,
    user: process.env.SMTP_USER || null,
    from: process.env.SMTP_FROM || process.env.SMTP_USER || null,
  });
});

export default router;
