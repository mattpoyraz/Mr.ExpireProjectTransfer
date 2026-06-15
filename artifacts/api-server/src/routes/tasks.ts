import { Router } from "express";
import { db } from "@workspace/db";
import { tasks, products } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function formatTask(t: any, productName?: string | null) {
  return {
    ...t,
    productName: productName ?? null,
    completed: t.completed,
    dueDate: t.dueDate ?? null,
    description: t.description ?? null,
    assignedTo: t.assignedTo ?? null,
    productId: t.productId ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

router.get("/tasks", async (req, res) => {
  try {
    const { completed, assignedTo } = req.query;

    const rows = await db
      .select({ task: tasks, productName: products.name })
      .from(tasks)
      .leftJoin(products, eq(tasks.productId, products.id))
      .orderBy(tasks.createdAt);

    let result = rows.map((r) => formatTask(r.task, r.productName));

    if (completed !== undefined) {
      result = result.filter((t) => t.completed === (completed === "true"));
    }

    if (assignedTo) {
      result = result.filter((t) => t.assignedTo === assignedTo);
    }

    res.json(result.reverse());
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/tasks", async (req, res) => {
  try {
    const { title, description, assignedTo, dueDate, productId, priority } = req.body;
    if (!title) return res.status(400).json({ error: "Görev başlığı zorunludur" });

    const [task] = await db
      .insert(tasks)
      .values({
        title,
        description: description || null,
        assignedTo: assignedTo || null,
        dueDate: dueDate || null,
        productId: productId || null,
        priority: priority || "medium",
        completed: false,
      })
      .returning();

    let productName: string | null = null;
    if (task.productId) {
      const [p] = await db.select().from(products).where(eq(products.id, task.productId));
      productName = p?.name ?? null;
    }

    res.status(201).json(formatTask(task, productName));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/tasks/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const updates: Record<string, any> = {};
    const fields = ["title", "description", "assignedTo", "dueDate", "completed", "priority"];
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    updates.updatedAt = new Date();

    const [task] = await db.update(tasks).set(updates).where(eq(tasks.id, id)).returning();
    if (!task) return res.status(404).json({ error: "Görev bulunamadı" });

    let productName: string | null = null;
    if (task.productId) {
      const [p] = await db.select().from(products).where(eq(products.id, task.productId));
      productName = p?.name ?? null;
    }

    res.json(formatTask(task, productName));
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/tasks/:id", async (req, res) => {
  try {
    await db.delete(tasks).where(eq(tasks.id, Number(req.params.id)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
