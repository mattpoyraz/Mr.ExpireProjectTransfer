import { Router } from "express";
import { db } from "@workspace/db";
import { products, categories, suppliers, alerts } from "@workspace/db";
import { eq, ilike, and, lte, sql, isNotNull } from "drizzle-orm";
import { differenceInDays, parseISO, format } from "date-fns";

const router = Router();

function getStatus(expiryDate: string): { status: string; daysUntilExpiry: number } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = parseISO(expiryDate);
  expiry.setHours(0, 0, 0, 0);
  const days = differenceInDays(expiry, today);

  let status: string;
  if (days < 0) status = "expired";
  else if (days <= 7) status = "warning_7";
  else if (days <= 14) status = "warning_14";
  else if (days <= 30) status = "warning_30";
  else status = "safe";

  return { status, daysUntilExpiry: days };
}

function formatProduct(product: any, categoryName?: string | null, supplierName?: string | null) {
  const { status, daysUntilExpiry } = getStatus(product.expiryDate);
  return {
    ...product,
    categoryName: categoryName ?? null,
    supplierName: supplierName ?? null,
    status,
    daysUntilExpiry,
    purchaseDate: product.purchaseDate ?? null,
    expiryDate: product.expiryDate,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

// GET /products
router.get("/products", async (req, res) => {
  try {
    const { status, categoryId, search, storeOrWarehouse, expiringDays } = req.query;

    const rows = await db
      .select({
        product: products,
        categoryName: categories.name,
        supplierName: suppliers.name,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id));

    let result = rows.map((r) =>
      formatProduct(r.product, r.categoryName, r.supplierName)
    );

    if (search) {
      const s = (search as string).toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          (p.barcode && p.barcode.toLowerCase().includes(s)) ||
          (p.brand && p.brand.toLowerCase().includes(s))
      );
    }

    if (status) {
      result = result.filter((p) => p.status === status);
    }

    if (categoryId) {
      result = result.filter((p) => p.categoryId === Number(categoryId));
    }

    if (storeOrWarehouse) {
      result = result.filter(
        (p) => p.storeOrWarehouse === (storeOrWarehouse as string)
      );
    }

    if (expiringDays) {
      const days = Number(expiringDays);
      result = result.filter(
        (p) => p.daysUntilExpiry >= 0 && p.daysUntilExpiry <= days
      );
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /products
router.post("/products", async (req, res) => {
  try {
    const { name, barcode, brand, categoryId, supplierId, purchaseDate, expiryDate, boxQuantity, shelfLocation, storeOrWarehouse, notes, photoUrl } = req.body;

    if (!name || !expiryDate) {
      return res.status(400).json({ error: "Ürün adı ve son kullanma tarihi zorunludur" });
    }

    const [product] = await db
      .insert(products)
      .values({
        name,
        barcode: barcode || null,
        brand: brand || null,
        categoryId: categoryId || null,
        supplierId: supplierId || null,
        purchaseDate: purchaseDate || null,
        expiryDate,
        boxQuantity: boxQuantity || null,
        shelfLocation: shelfLocation || null,
        storeOrWarehouse: storeOrWarehouse || null,
        notes: notes || null,
        photoUrl: photoUrl || null,
      })
      .returning();

    // Auto-create alerts based on expiry
    const { daysUntilExpiry } = getStatus(product.expiryDate);
    const alertThresholds = [
      { days: 60, type: "days_60" },
      { days: 30, type: "days_30" },
      { days: 14, type: "days_14" },
      { days: 7, type: "days_7" },
    ];

    for (const threshold of alertThresholds) {
      if (daysUntilExpiry <= threshold.days) {
        await db.insert(alerts).values({
          productId: product.id,
          alertType: threshold.type,
          acknowledged: false,
        }).onConflictDoNothing();
      }
    }

    if (daysUntilExpiry < 0) {
      await db.insert(alerts).values({
        productId: product.id,
        alertType: "expired",
        acknowledged: false,
      }).onConflictDoNothing();
    }

    const rows = await db
      .select({ product: products, categoryName: categories.name, supplierName: suppliers.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id))
      .where(eq(products.id, product.id));

    const row = rows[0];
    res.status(201).json(formatProduct(row.product, row.categoryName, row.supplierName));
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /products/export
router.get("/products/export", async (req, res) => {
  try {
    const rows = await db
      .select({ product: products, categoryName: categories.name, supplierName: suppliers.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id));

    const formatted = rows.map((r) => formatProduct(r.product, r.categoryName, r.supplierName));

    const headers = ["id", "name", "barcode", "brand", "categoryName", "supplierName", "purchaseDate", "expiryDate", "boxQuantity", "shelfLocation", "storeOrWarehouse", "notes", "status", "daysUntilExpiry"];
    const csvLines = [
      headers.join(","),
      ...formatted.map((p) =>
        headers.map((h) => {
          const val = (p as any)[h];
          if (val === null || val === undefined) return "";
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(",")
      ),
    ];

    res.json({
      csvData: csvLines.join("\n"),
      filename: `urunler_${format(new Date(), "yyyy-MM-dd")}.csv`,
      count: formatted.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /products/import
router.post("/products/import", async (req, res) => {
  try {
    const { csvData } = req.body;
    if (!csvData) return res.status(400).json({ error: "CSV verisi zorunludur" });

    const lines = csvData.split("\n").filter((l: string) => l.trim());
    if (lines.length < 2) return res.json({ imported: 0, skipped: 0, errors: ["CSV boş"] });

    const headers = lines[0].split(",").map((h: string) => h.replace(/"/g, "").trim());
    let imported = 0, skipped = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      try {
        const values = lines[i].split(",").map((v: string) => v.replace(/^"|"$/g, "").trim());
        const row: Record<string, string> = {};
        headers.forEach((h: string, idx: number) => { row[h] = values[idx] ?? ""; });

        if (!row.name || !row.expiryDate) {
          skipped++;
          errors.push(`Satır ${i + 1}: Ürün adı veya son kullanma tarihi eksik`);
          continue;
        }

        await db.insert(products).values({
          name: row.name,
          barcode: row.barcode || null,
          brand: row.brand || null,
          purchaseDate: row.purchaseDate || null,
          expiryDate: row.expiryDate,
          boxQuantity: row.boxQuantity ? Number(row.boxQuantity) : null,
          shelfLocation: row.shelfLocation || null,
          storeOrWarehouse: row.storeOrWarehouse || null,
          notes: row.notes || null,
        });
        imported++;
      } catch {
        skipped++;
        errors.push(`Satır ${i + 1}: Hata`);
      }
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /products/barcode/:barcode
router.get("/products/barcode/:barcode", async (req, res) => {
  try {
    const { barcode } = req.params;
    const rows = await db
      .select({ product: products, categoryName: categories.name, supplierName: suppliers.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id))
      .where(eq(products.barcode, barcode));

    if (!rows.length) return res.status(404).json({ error: "Ürün bulunamadı" });
    const row = rows[0];
    res.json(formatProduct(row.product, row.categoryName, row.supplierName));
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /products/:id
router.get("/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db
      .select({ product: products, categoryName: categories.name, supplierName: suppliers.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id))
      .where(eq(products.id, id));

    if (!rows.length) return res.status(404).json({ error: "Ürün bulunamadı" });
    const row = rows[0];
    res.json(formatProduct(row.product, row.categoryName, row.supplierName));
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PATCH /products/:id
router.patch("/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const updates: Record<string, any> = {};
    const fields = ["name", "barcode", "brand", "categoryId", "supplierId", "purchaseDate", "expiryDate", "boxQuantity", "shelfLocation", "storeOrWarehouse", "notes", "photoUrl"];
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    updates.updatedAt = new Date();

    const [updated] = await db.update(products).set(updates).where(eq(products.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Ürün bulunamadı" });

    const rows = await db
      .select({ product: products, categoryName: categories.name, supplierName: suppliers.name })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(suppliers, eq(products.supplierId, suppliers.id))
      .where(eq(products.id, id));

    const row = rows[0];
    res.json(formatProduct(row.product, row.categoryName, row.supplierName));
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /products/:id
router.delete("/products/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(products).where(eq(products.id, id));
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
