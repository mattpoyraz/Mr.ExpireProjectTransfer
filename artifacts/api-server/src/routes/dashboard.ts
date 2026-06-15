import { Router } from "express";
import { db } from "@workspace/db";
import { products, categories, alerts, tasks } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { differenceInDays, parseISO } from "date-fns";

const router = Router();

router.get("/dashboard/summary", async (req, res) => {
  try {
    const allProducts = await db
      .select({ product: products, categoryName: categories.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id));

    const today = new Date(); today.setHours(0, 0, 0, 0);

    let totalProducts = 0;
    let checkToday = 0;
    let expiring7Days = 0;
    let expiring30Days = 0;
    let expired = 0;
    let safe = 0;

    const categoryMap: Record<string, { name: string; expiredCount: number; expiringSoonCount: number; totalCount: number; id: number | null }> = {};

    for (const row of allProducts) {
      const p = row.product;
      const expiry = parseISO(p.expiryDate); expiry.setHours(0, 0, 0, 0);
      const days = differenceInDays(expiry, today);

      totalProducts++;

      const catKey = row.categoryName || "Kategorisiz";
      if (!categoryMap[catKey]) {
        categoryMap[catKey] = { name: catKey, expiredCount: 0, expiringSoonCount: 0, totalCount: 0, id: p.categoryId ?? null };
      }
      categoryMap[catKey].totalCount++;

      if (days < 0) {
        expired++;
        categoryMap[catKey].expiredCount++;
      } else if (days === 0) {
        checkToday++;
        categoryMap[catKey].expiringSoonCount++;
      } else if (days <= 7) {
        expiring7Days++;
        categoryMap[catKey].expiringSoonCount++;
      } else if (days <= 30) {
        expiring30Days++;
      } else {
        safe++;
      }
    }

    const riskCategories = Object.values(categoryMap)
      .filter((c) => c.expiredCount > 0 || c.expiringSoonCount > 0)
      .sort((a, b) => (b.expiredCount + b.expiringSoonCount) - (a.expiredCount + a.expiringSoonCount))
      .slice(0, 5)
      .map((c) => ({
        categoryId: c.id,
        categoryName: c.name,
        expiredCount: c.expiredCount,
        expiringSoonCount: c.expiringSoonCount,
        totalCount: c.totalCount,
      }));

    const [alertCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(alerts)
      .where(eq(alerts.acknowledged, false));

    const [taskCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(eq(tasks.completed, false));

    res.json({
      totalProducts,
      checkToday,
      expiring7Days,
      expiring30Days,
      expired,
      safe,
      riskCategories,
      unacknowledgedAlerts: Number(alertCount.count),
      pendingTasks: Number(taskCount.count),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
