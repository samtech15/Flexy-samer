import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, transactionsTable, commissionsTable,
  walletsTable, inventoryTable, invoicesTable, salesTable, repairTicketsTable,
  flexyRechargesTable, gamePurchasesTable, iptvSubscriptionsTable, notificationsTable,
} from "@workspace/db/schema";
import { eq, sql, desc, or } from "drizzle-orm";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";
import bcrypt from "bcryptjs";
import { sendActivationEmail } from "../lib/email";

const router: IRouter = Router();

router.get("/admin/wholesale-users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const wholesalers = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.role, "wholesale"))
      .orderBy(desc(usersTable.createdAt));

    const safe = wholesalers.map(({ passwordHash: _ph, ...u }) => u);
    res.json({ users: safe, total: safe.length });
  } catch (err) {
    req.log.error({ err }, "Failed to list wholesale users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/all-users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const users = await db
      .select()
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt));

    const safe = users.map(({ passwordHash: _ph, ...u }) => u);
    res.json({ users: safe, total: safe.length });
  } catch (err) {
    req.log.error({ err }, "Failed to list all users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/wholesale-users/:userId/top-up", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    const { amount, note } = req.body as { amount: number; note?: string };

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: "Bad Request", message: "يرجى إدخال مبلغ صحيح أكبر من الصفر" });
    }

    const amountNum = Number(amount);

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const [updated] = await db
      .update(usersTable)
      .set({
        balance: sql`${usersTable.balance} + ${amountNum.toFixed(2)}`,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, userId))
      .returning();

    const { passwordHash: _ph, ...safe } = updated;
    res.json({
      user: safe,
      message: `تم شحن ${amountNum.toFixed(2)} DA لحساب ${target.name} بنجاح`,
      note: note || null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to top up wholesale user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/users/:userId/toggle-active", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const newActive = !target.isActive;
    const [updated] = await db
      .update(usersTable)
      .set({ isActive: newActive, updatedAt: new Date() })
      .where(eq(usersTable.id, userId))
      .returning();

    const { passwordHash: _ph, ...safe } = updated;

    let emailResult: { sent: boolean; error?: string; preview?: object } | null = null;
    if (newActive && target.email) {
      emailResult = await sendActivationEmail({
        toEmail: target.email,
        toName: target.name,
        shopName: target.shopName,
        phone: target.phone,
      });
    }

    res.json({
      user: safe,
      message: newActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب",
      emailSent: emailResult?.sent ?? false,
      emailError: emailResult?.error ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to toggle user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/users/:userId/change-password", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    const { newPassword, sendEmail } = req.body as { newPassword: string; sendEmail?: boolean };

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: "Bad Request", message: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" });
    }

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const [updated] = await db
      .update(usersTable)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(usersTable.id, userId))
      .returning();

    const { passwordHash: _ph, ...safe } = updated;

    let emailResult: { sent: boolean; error?: string } | null = null;
    if (sendEmail && target.email) {
      emailResult = await sendActivationEmail({
        toEmail: target.email,
        toName: target.name,
        shopName: target.shopName,
        phone: target.phone,
        tempPassword: newPassword,
      });
    }

    res.json({
      user: safe,
      message: `تم تغيير كلمة مرور ${target.name} بنجاح`,
      emailSent: emailResult?.sent ?? false,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to change password");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/users/:userId/edit", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    const { name, shopName, phone, email, commissionRate } = req.body as Record<string, string>;

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });

    const updateData: Partial<typeof usersTable.$inferInsert> = { updatedAt: new Date() };
    if (name?.trim()) updateData.name = name.trim();
    if (shopName !== undefined) updateData.shopName = shopName.trim() || null;
    if (phone !== undefined) updateData.phone = phone.trim() || null;
    if (email?.trim()) updateData.email = email.trim();
    if (commissionRate !== undefined) updateData.commissionRate = commissionRate;

    const [updated] = await db.update(usersTable).set(updateData).where(eq(usersTable.id, userId)).returning();
    const { passwordHash: _ph, ...safe } = updated;
    res.json({ user: safe, message: `تم تحديث بيانات ${updated.name} بنجاح` });
  } catch (err) {
    req.log.error({ err }, "Failed to edit user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/users/:userId", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;

    if (userId === req.user!.id) {
      return res.status(400).json({ error: "Bad Request", message: "لا يمكنك حذف حسابك الخاص" });
    }

    const [target] = await db.select({ id: usersTable.id, name: usersTable.name, role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    if (target.role === "admin") {
      return res.status(403).json({ error: "Forbidden", message: "لا يمكن حذف حساب مدير" });
    }

    await db.transaction(async (tx) => {
      await tx.delete(notificationsTable).where(eq(notificationsTable.userId, userId));
      await tx.delete(flexyRechargesTable).where(eq(flexyRechargesTable.userId, userId));
      await tx.delete(gamePurchasesTable).where(eq(gamePurchasesTable.userId, userId));
      await tx.delete(iptvSubscriptionsTable).where(eq(iptvSubscriptionsTable.userId, userId));
      await tx.delete(repairTicketsTable).where(eq(repairTicketsTable.userId, userId));
      await tx.delete(salesTable).where(eq(salesTable.userId, userId));
      await tx.delete(inventoryTable).where(eq(inventoryTable.userId, userId));
      await tx.delete(invoicesTable).where(eq(invoicesTable.userId, userId));
      await tx.delete(transactionsTable).where(eq(transactionsTable.userId, userId));
      await tx.delete(commissionsTable).where(
        or(eq(commissionsTable.retailId, userId), eq(commissionsTable.wholesaleId, userId))
      );
      await tx.delete(walletsTable).where(eq(walletsTable.userId, userId));
      await tx.delete(usersTable).where(eq(usersTable.id, userId));
    });

    res.json({ message: `تم حذف حساب ${target.name} بنجاح` });
  } catch (err) {
    req.log.error({ err }, "Failed to delete user");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
