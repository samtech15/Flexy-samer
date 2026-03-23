import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const forgotPasswordRequestsTable = pgTable("forgot_password_requests", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  phone: text("phone"),
  email: text("email"),
  role: text("role").notNull(),
  isResolved: boolean("is_resolved").notNull().default(false),
  resolvedAt: timestamp("resolved_at"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type ForgotPasswordRequest = typeof forgotPasswordRequestsTable.$inferSelect;
