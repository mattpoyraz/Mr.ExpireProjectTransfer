import { Router } from "express";
import { db } from "@workspace/db";
import { suppliers } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/suppliers", async (req, res) => {
  try {
    const rows = await db.select().from(suppliers).orderBy(suppliers.name);
    res.json(rows.map((r) => ({ ...r, contactInfo: r.contactInfo ?? null, createdAt: r.createdAt.toISOString() })));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/suppliers", async (req, res) => {
  try {
    const { name, contactInfo } = req.body;
    if (!name) return res.status(400).json({ error: "Tedarikçi adı zorunludur" });
    const [sup] = await db.insert(suppliers).values({ name, contactInfo: contactInfo || null }).returning();
    res.status(201).json({ ...sup, contactInfo: sup.contactInfo ?? null, createdAt: sup.createdAt.toISOString() });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/suppliers/:id", async (req, res) => {
  try {
    await db.delete(suppliers).where(eq(suppliers.id, Number(req.params.id)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
