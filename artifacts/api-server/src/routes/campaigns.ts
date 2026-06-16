import { Router } from "express";
import { db } from "@workspace/db";
import { campaigns, campaignProducts, products } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(dateStr);
  exp.setHours(0, 0, 0, 0);
  return Math.round((exp.getTime() - today.getTime()) / 86_400_000);
}

function productStatus(days: number) {
  if (days < 0) return "expired";
  if (days <= 7) return "warning_7";
  if (days <= 14) return "warning_14";
  if (days <= 30) return "warning_30";
  return "safe";
}

function formatProduct(p: any, discount: number) {
  const days = daysUntil(p.expiryDate);
  return {
    id: p.id,
    name: p.name,
    brand: p.brand ?? null,
    barcode: p.barcode ?? null,
    expiryDate: p.expiryDate,
    daysUntilExpiry: days,
    status: productStatus(days),
    shelfLocation: p.shelfLocation ?? null,
    storeOrWarehouse: p.storeOrWarehouse ?? null,
    boxQuantity: p.boxQuantity ?? null,
    photoUrl: p.photoUrl ?? null,
    discountPercent: discount,
    discountedPrice: null,
  };
}

// ─── GET /campaigns ───────────────────────────────────────────────────────────

router.get("/campaigns", async (_req, res) => {
  try {
    const rows = await db
      .select({
        campaign: campaigns,
        productCount: sql<number>`count(${campaignProducts.id})::int`,
      })
      .from(campaigns)
      .leftJoin(campaignProducts, eq(campaignProducts.campaignId, campaigns.id))
      .groupBy(campaigns.id)
      .orderBy(campaigns.createdAt);

    res.json(
      rows.map((r) => ({
        ...r.campaign,
        productCount: r.productCount ?? 0,
        createdAt: r.campaign.createdAt.toISOString(),
        updatedAt: r.campaign.updatedAt.toISOString(),
      })).reverse()
    );
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── POST /campaigns ──────────────────────────────────────────────────────────

router.post("/campaigns", async (req, res) => {
  try {
    const { name, discountPercent, status, notes, startDate, endDate } = req.body;
    if (!name) return res.status(400).json({ error: "Kampanya adı zorunludur" });

    const [c] = await db
      .insert(campaigns)
      .values({
        name,
        discountPercent: discountPercent ?? 50,
        status: status ?? "draft",
        notes: notes ?? null,
        startDate: startDate ?? null,
        endDate: endDate ?? null,
      })
      .returning();

    res.status(201).json({ ...c, productCount: 0, createdAt: c.createdAt.toISOString(), updatedAt: c.updatedAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── GET /campaigns/product/:productId ───────────────────────────────────────
// Returns all campaigns (with membership flag) for a specific product

router.get("/campaigns/product/:productId", async (req, res) => {
  try {
    const productId = Number(req.params.productId);

    const allCampaigns = await db
      .select({
        campaign: campaigns,
        productCount: sql<number>`count(${campaignProducts.id})::int`,
      })
      .from(campaigns)
      .leftJoin(campaignProducts, eq(campaignProducts.campaignId, campaigns.id))
      .groupBy(campaigns.id)
      .orderBy(campaigns.createdAt);

    const memberRows = await db
      .select({ campaignId: campaignProducts.campaignId })
      .from(campaignProducts)
      .where(eq(campaignProducts.productId, productId));

    const memberSet = new Set(memberRows.map((r) => r.campaignId));

    res.json(
      allCampaigns
        .map((r) => ({
          ...r.campaign,
          productCount: r.productCount ?? 0,
          isMember: memberSet.has(r.campaign.id),
          createdAt: r.campaign.createdAt.toISOString(),
          updatedAt: r.campaign.updatedAt.toISOString(),
        }))
        .reverse()
    );
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── GET /campaigns/:id ───────────────────────────────────────────────────────

router.get("/campaigns/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [c] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    if (!c) return res.status(404).json({ error: "Kampanya bulunamadı" });

    const rows = await db
      .select({ cp: campaignProducts, product: products })
      .from(campaignProducts)
      .innerJoin(products, eq(campaignProducts.productId, products.id))
      .where(eq(campaignProducts.campaignId, id));

    const items = rows.map((r) =>
      formatProduct(r.product, r.cp.customDiscount ?? c.discountPercent)
    );

    res.json({
      ...c,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      products: items,
    });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── PATCH /campaigns/:id ─────────────────────────────────────────────────────

router.patch("/campaigns/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const fields = ["name", "discountPercent", "status", "notes", "startDate", "endDate"];
    const updates: Record<string, any> = { updatedAt: new Date() };
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }

    const [c] = await db.update(campaigns).set(updates).where(eq(campaigns.id, id)).returning();
    if (!c) return res.status(404).json({ error: "Kampanya bulunamadı" });

    res.json({ ...c, createdAt: c.createdAt.toISOString(), updatedAt: c.updatedAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── DELETE /campaigns/:id ────────────────────────────────────────────────────

router.delete("/campaigns/:id", async (req, res) => {
  try {
    await db.delete(campaigns).where(eq(campaigns.id, Number(req.params.id)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── POST /campaigns/:id/products ─────────────────────────────────────────────

router.post("/campaigns/:id/products", async (req, res) => {
  try {
    const campaignId = Number(req.params.id);
    const { productIds, customDiscount } = req.body as { productIds: number[]; customDiscount?: number };
    if (!Array.isArray(productIds) || !productIds.length) {
      return res.status(400).json({ error: "productIds dizisi zorunludur" });
    }

    // Skip duplicates
    const existing = await db
      .select({ productId: campaignProducts.productId })
      .from(campaignProducts)
      .where(eq(campaignProducts.campaignId, campaignId));
    const existingIds = new Set(existing.map((e) => e.productId));
    const toAdd = productIds.filter((id) => !existingIds.has(id));

    if (toAdd.length) {
      await db.insert(campaignProducts).values(
        toAdd.map((productId) => ({ campaignId, productId, customDiscount: customDiscount ?? null }))
      );
    }

    res.status(201).json({ added: toAdd.length });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── DELETE /campaigns/:id/products/:productId ────────────────────────────────

router.delete("/campaigns/:id/products/:productId", async (req, res) => {
  try {
    await db
      .delete(campaignProducts)
      .where(
        and(
          eq(campaignProducts.campaignId, Number(req.params.id)),
          eq(campaignProducts.productId, Number(req.params.productId))
        )
      );
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── GET /campaigns/suggestions ───────────────────────────────────────────────
// Returns products with status warning_7, warning_14, warning_30 not yet in any active campaign

router.get("/campaigns/suggestions", async (_req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in30 = new Date(today);
    in30.setDate(in30.getDate() + 30);

    const rows = await db.select().from(products);

    const result = rows
      .map((p) => {
        const days = daysUntil(p.expiryDate);
        return { ...p, daysUntilExpiry: days, status: productStatus(days) };
      })
      .filter((p) => ["warning_7", "warning_14", "warning_30"].includes(p.status))
      .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)
      .map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand ?? null,
        barcode: p.barcode ?? null,
        expiryDate: p.expiryDate,
        daysUntilExpiry: p.daysUntilExpiry,
        status: p.status,
        shelfLocation: p.shelfLocation ?? null,
        storeOrWarehouse: p.storeOrWarehouse ?? null,
        boxQuantity: p.boxQuantity ?? null,
        photoUrl: p.photoUrl ?? null,
      }));

    res.json(result);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
