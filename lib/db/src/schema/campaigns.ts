import { pgTable, serial, text, integer, timestamp, date, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { products } from "./products";

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  discountPercent: integer("discount_percent").notNull().default(50),
  status: text("status").notNull().default("draft"), // draft | active | ended
  notes: text("notes"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const campaignProducts = pgTable("campaign_products", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  customDiscount: integer("custom_discount"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCampaignSchema = createInsertSchema(campaigns).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCampaignProductSchema = createInsertSchema(campaignProducts).omit({ id: true, createdAt: true });

export type Campaign = typeof campaigns.$inferSelect;
export type CampaignProduct = typeof campaignProducts.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
