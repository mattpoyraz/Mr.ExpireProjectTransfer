import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { products } from "./products";

export const notificationLogs = pgTable("notification_logs", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  alertType: text("alert_type").notNull(),
  email: text("email").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

export type NotificationLog = typeof notificationLogs.$inferSelect;
