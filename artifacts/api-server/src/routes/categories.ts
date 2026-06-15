import { Router } from "express";
import { db } from "@workspace/db";
import { categories } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/categories", async (req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(categories.name);
    res.json(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/categories", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Kategori adı zorunludur" });
    const [cat] = await db.insert(categories).values({ name }).returning();
    res.status(201).json({ ...cat, createdAt: cat.createdAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/categories/:id", async (req, res) => {
  try {
    await db.delete(categories).where(eq(categories.id, Number(req.params.id)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
