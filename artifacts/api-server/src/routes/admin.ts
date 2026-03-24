import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  usersTable, transactionsTable, commissionsTable,
  walletsTable, inventoryTable, invoicesTable, salesTable, repairTicketsTable,
  flexyRechargesTable, gamePurchasesTable, iptvSubscriptionsTable, notificationsTable,
  forgotPasswordRequestsTable,
} from "@workspace/db/schema";
import { eq, sql, desc, or } from "drizzle-orm";
import { requireAuth, requireRole, syncWalletBalance, type AuthenticatedRequest } from "../lib/auth";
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

router.post("/admin/users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { name, shopName, phone, email, password, role, commissionRate, referredBy } = req.body as {
      name: string; shopName?: string; phone?: string; email: string;
      password: string; role: "wholesale" | "retail"; commissionRate?: string; referredBy?: string;
    };

    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: "Bad Request", message: "بيانات غير مكتملة أو كلمة المرور قصيرة جداً (6 أحرف على الأقل)" });
    }
    if (!["wholesale", "retail"].includes(role)) {
      return res.status(400).json({ error: "Bad Request", message: "الدور غير صحيح" });
    }

    const [exists] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email.trim())).limit(1);
    if (exists) return res.status(409).json({ error: "Conflict", message: "البريد الإلكتروني مستخدم بالفعل" });

    if (role === "retail" && referredBy) {
      const [wholesaler] = await db.select({ id: usersTable.id, role: usersTable.role }).from(usersTable).where(eq(usersTable.id, referredBy)).limit(1);
      if (!wholesaler || wholesaler.role !== "wholesale") {
        return res.status(400).json({ error: "Bad Request", message: "تاجر الجملة المحدد غير صحيح" });
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const id = crypto.randomUUID();
    const referralCode = `SF${name.trim().slice(0, 3).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const [newUser] = await db.insert(usersTable).values({
      id, name: name.trim(), email: email.trim(),
      shopName: shopName?.trim() || null,
      phone: phone?.trim() || null,
      passwordHash, role,
      commissionRate: role === "wholesale" ? (commissionRate ?? "5") : "2",
      referralCode, isActive: true, profileComplete: true,
      referredBy: role === "retail" && referredBy ? referredBy : null,
    }).returning();

    const { passwordHash: _ph, ...safe } = newUser;
    res.json({ user: safe, message: `تم إنشاء حساب ${newUser.name} بنجاح` });
  } catch (err) {
    req.log.error({ err }, "Failed to create user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/wholesale-users/:userId/top-up", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    const { amount, note } = req.body as { amount: number; note?: string };

    if (!amount || isNaN(Number(amount)) || Number(amount) === 0) {
      return res.status(400).json({ error: "Bad Request", message: "يرجى إدخال مبلغ صحيح (موجب للإضافة، سالب للإنقاص)" });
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

    await syncWalletBalance(userId, updated.balance);

    await db.insert(transactionsTable).values({
      id: crypto.randomUUID(),
      userId,
      type: "wallet_topup",
      amount: amountNum.toFixed(2),
      description: amountNum > 0
        ? `شحن رصيد من المطور: ${amountNum.toFixed(2)} DA${note ? ` — ${note}` : ""}`
        : `إنقاص رصيد من المطور: ${Math.abs(amountNum).toFixed(2)} DA${note ? ` — ${note}` : ""}`,
      status: "completed",
    });

    await db.insert(notificationsTable).values({
      id: crypto.randomUUID(),
      userId,
      type: "transaction",
      title: amountNum > 0 ? "تم شحن رصيدك" : "تم خصم من رصيدك",
      message: amountNum > 0
        ? `تمت إضافة ${amountNum.toFixed(2)} DA إلى رصيدك بواسطة المطور. رصيدك الحالي: ${updated.balance} DA`
        : `تم خصم ${Math.abs(amountNum).toFixed(2)} DA من رصيدك بواسطة المطور. رصيدك الحالي: ${updated.balance} DA`,
      isRead: false,
    });

    const { passwordHash: _ph, ...safe } = updated;
    const action = amountNum > 0 ? `شحن ${amountNum.toFixed(2)} DA` : `إنقاص ${Math.abs(amountNum).toFixed(2)} DA`;
    res.json({
      user: safe,
      message: `تم ${action} من حساب ${target.name} بنجاح`,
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

router.patch("/admin/users/:userId", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    const { referredBy } = req.body as { referredBy?: string | null };

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });

    if (target.role !== "retail") {
      return res.status(400).json({ error: "Bad Request", message: "يمكن تعيين تاجر الجملة لتجار التجزئة فقط" });
    }

    if (referredBy) {
      const [wholesaler] = await db.select({ id: usersTable.id, role: usersTable.role }).from(usersTable).where(eq(usersTable.id, referredBy)).limit(1);
      if (!wholesaler || wholesaler.role !== "wholesale") {
        return res.status(400).json({ error: "Bad Request", message: "تاجر الجملة المحدد غير صحيح" });
      }
    }

    const [updated] = await db.update(usersTable).set({ referredBy: referredBy || null, updatedAt: new Date() }).where(eq(usersTable.id, userId)).returning();
    const { passwordHash: _ph, ...safe } = updated;
    res.json({ user: safe, message: `تم تحديث تاجر الجملة لـ ${updated.name} بنجاح` });
  } catch (err) {
    req.log.error({ err }, "Failed to update referredBy");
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

router.get("/admin/forgot-password-requests", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const requests = await db
      .select({
        id: forgotPasswordRequestsTable.id,
        userId: forgotPasswordRequestsTable.userId,
        userName: usersTable.name,
        userPhone: forgotPasswordRequestsTable.phone,
        userEmail: forgotPasswordRequestsTable.email,
        userRole: forgotPasswordRequestsTable.role,
        status: forgotPasswordRequestsTable.isResolved,
        note: forgotPasswordRequestsTable.note,
        createdAt: forgotPasswordRequestsTable.createdAt,
      })
      .from(forgotPasswordRequestsTable)
      .leftJoin(usersTable, eq(forgotPasswordRequestsTable.userId, usersTable.id))
      .orderBy(desc(forgotPasswordRequestsTable.createdAt));

    const mapped = requests.map((r) => ({
      ...r,
      status: r.status ? "resolved" : "pending",
    }));

    res.json({ requests: mapped });
  } catch (err) {
    req.log.error({ err }, "Failed to list forgot-password requests");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
