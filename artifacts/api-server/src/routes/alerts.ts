import { Router } from "express";
import { db } from "@workspace/db";
import { alerts, products } from "@workspace/db";
import { eq } from "drizzle-orm";
import { differenceInDays, parseISO } from "date-fns";

const router = Router();

router.get("/alerts", async (req, res) => {
  try {
    const { acknowledged } = req.query;

    const rows = await db
      .select({ alert: alerts, product: products })
      .from(alerts)
      .leftJoin(products, eq(alerts.productId, products.id))
      .orderBy(alerts.createdAt);

    let result = rows
      .filter((r) => r.product !== null)
      .map((r) => {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const expiry = parseISO(r.product!.expiryDate); expiry.setHours(0, 0, 0, 0);
        return {
          id: r.alert.id,
          productId: r.alert.productId,
          productName: r.product!.name,
          expiryDate: r.product!.expiryDate,
          daysUntilExpiry: differenceInDays(expiry, today),
          alertType: r.alert.alertType,
          acknowledged: r.alert.acknowledged,
          createdAt: r.alert.createdAt.toISOString(),
        };
      });

    if (acknowledged !== undefined) {
      const ack = acknowledged === "true";
      result = result.filter((a) => a.acknowledged === ack);
    }

    res.json(result.reverse());
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/alerts/:id/acknowledge", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(alerts)
      .set({ acknowledged: true })
      .where(eq(alerts.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Uyarı bulunamadı" });

    const rows = await db
      .select({ alert: alerts, product: products })
      .from(alerts)
      .leftJoin(products, eq(alerts.productId, products.id))
      .where(eq(alerts.id, id));

    const r = rows[0];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const expiry = parseISO(r.product!.expiryDate); expiry.setHours(0, 0, 0, 0);

    res.json({
      id: r.alert.id,
      productId: r.alert.productId,
      productName: r.product!.name,
      expiryDate: r.product!.expiryDate,
      daysUntilExpiry: differenceInDays(expiry, today),
      alertType: r.alert.alertType,
      acknowledged: r.alert.acknowledged,
      createdAt: r.alert.createdAt.toISOString(),
    });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
