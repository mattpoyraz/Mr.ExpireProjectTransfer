import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const notificationSettings = pgTable("notification_settings", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  active: boolean("active").default(true).notNull(),
  alertDays60: boolean("alert_days_60").default(true).notNull(),
  alertDays30: boolean("alert_days_30").default(true).notNull(),
  alertDays14: boolean("alert_days_14").default(true).notNull(),
  alertDays7: boolean("alert_days_7").default(true).notNull(),
  alertExpired: boolean("alert_expired").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type NotificationSetting = typeof notificationSettings.$inferSelect;
