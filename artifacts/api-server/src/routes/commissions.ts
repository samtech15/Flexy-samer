import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, and, gte, desc, isNotNull, sql } from "drizzle-orm";
import { requireAuth, requireRole, type AuthenticatedRequest, getStaticCommissionRate } from "../lib/auth";

const router: IRouter = Router();

router.get("/commissions", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;

    const whereClause = user.role === "admin"
      ? undefined
      : eq(commissionsTable.wholesaleId, user.id);

    const commissions = whereClause
      ? await db.select().from(commissionsTable).where(whereClause).orderBy(desc(commissionsTable.createdAt))
      : await db.select().from(commissionsTable).orderBy(desc(commissionsTable.createdAt));

    const commissionsWithUsers = await Promise.all(
      commissions.map(async (c) => {
        const [retailUser] = await db.select().from(usersTable).where(eq(usersTable.id, c.retailId)).limit(1);
        const [wholesaleUser] = await db.select().from(usersTable).where(eq(usersTable.id, c.wholesaleId)).limit(1);
        return { ...c, retailUser, wholesaleUser };
      }),
    );

    res.json({
      commissions: commissionsWithUsers,
      total: commissionsWithUsers.length,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list commissions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/commissions/stats", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const isAdmin = user.role === "admin";

    const buildWhere = (extra?: ReturnType<typeof and>) => {
      if (isAdmin) return extra;
      return extra ? and(eq(commissionsTable.wholesaleId, user.id), extra) : eq(commissionsTable.wholesaleId, user.id);
    };

    const [totalResult] = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(buildWhere());

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());

    const [monthResult] = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(buildWhere(gte(commissionsTable.createdAt, startOfMonth)));

    const [weekResult] = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(buildWhere(gte(commissionsTable.createdAt, startOfWeek)));

    const [{ retailCount }] = isAdmin
      ? await db.select({ retailCount: count() }).from(usersTable).where(eq(usersTable.role, "retail"))
      : await db.select({ retailCount: count() }).from(usersTable).where(eq(usersTable.referredBy, user.id));

    const [freshUser] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);

    const currentRate = isAdmin
      ? getStaticCommissionRate(0)
      : parseFloat(freshUser?.commissionRate ?? "2");

    res.json({
      totalEarned: totalResult.total ?? "0",
      thisMonth: monthResult.total ?? "0",
      thisWeek: weekResult.total ?? "0",
      retailCount,
      currentRate: currentRate.toString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get commission stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/commissions/retail-users", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const isAdmin = user.role === "admin";

    const retailUsers = isAdmin
      ? await db.select().from(usersTable).where(and(eq(usersTable.role, "retail"), isNotNull(usersTable.referredBy)))
      : await db.select().from(usersTable).where(eq(usersTable.referredBy, user.id));

    const safeUsers = retailUsers.map(({ passwordHash: _ph, ...u }) => u);

    res.json({
      users: safeUsers,
      total: safeUsers.length,
      page: 1,
      limit: 100,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get retail users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/commissions/retail-users/:userId/toggle-active", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const wholesaler = req.user!;
    const { userId } = req.params;

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const isAdmin = wholesaler.role === "admin";
    if (!isAdmin && target.referredBy !== wholesaler.id) {
      return res.status(403).json({ error: "Forbidden", message: "ليس لديك صلاحية تعديل هذا المستخدم" });
    }

    const [updated] = await db
      .update(usersTable)
      .set({ isActive: !target.isActive, updatedAt: new Date() })
      .where(eq(usersTable.id, userId))
      .returning();

    const { passwordHash: _ph, ...safe } = updated;
    res.json({ user: safe, message: updated.isActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب" });
  } catch (err) {
    req.log.error({ err }, "Failed to toggle user active status");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/commissions/retail-users/:userId/send-balance", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const sender = req.user!;
    const { userId } = req.params;
    const { amount } = req.body as { amount: number };

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: "Bad Request", message: "يرجى إدخال مبلغ صحيح أكبر من الصفر" });
    }

    const amountNum = Number(amount);

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const isAdmin = sender.role === "admin";
    if (!isAdmin && target.referredBy !== sender.id) {
      return res.status(403).json({ error: "Forbidden", message: "ليس لديك صلاحية إرسال رصيد لهذا المستخدم" });
    }

    const [freshSender] = await db.select().from(usersTable).where(eq(usersTable.id, sender.id)).limit(1);
    if (!freshSender) {
      return res.status(404).json({ error: "Not Found", message: "حسابك غير موجود" });
    }

    const senderBalance = parseFloat(freshSender.balance);
    if (!isAdmin && senderBalance < amountNum) {
      return res.status(400).json({ error: "Insufficient Balance", message: `رصيدك غير كافٍ (${senderBalance.toFixed(2)} DA)` });
    }

    await db.transaction(async (tx) => {
      if (!isAdmin) {
        await tx
          .update(usersTable)
          .set({
            balance: sql`${usersTable.balance} - ${amountNum.toFixed(2)}`,
            updatedAt: new Date(),
          })
          .where(eq(usersTable.id, sender.id));
      }

      await tx
        .update(usersTable)
        .set({
          balance: sql`${usersTable.balance} + ${amountNum.toFixed(2)}`,
          updatedAt: new Date(),
        })
        .where(eq(usersTable.id, userId));
    });

    res.json({
      message: `تم إرسال ${amountNum.toFixed(2)} DA إلى ${target.name} بنجاح`,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to send balance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/commissions/retail-users/:userId/deduct-balance", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const sender = req.user!;
    const { userId } = req.params;
    const { amount } = req.body as { amount: number };

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: "Bad Request", message: "يرجى إدخال مبلغ صحيح أكبر من الصفر" });
    }

    const amountNum = Number(amount);

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "Not Found", message: "المستخدم غير موجود" });
    }

    const isAdmin = sender.role === "admin";
    if (!isAdmin && target.referredBy !== sender.id) {
      return res.status(403).json({ error: "Forbidden", message: "ليس لديك صلاحية تعديل رصيد هذا المستخدم" });
    }

    const targetBalance = parseFloat(target.balance);
    if (targetBalance < amountNum) {
      return res.status(400).json({ error: "Insufficient Balance", message: `رصيد التاجر غير كافٍ (${targetBalance.toFixed(2)} DA)` });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(usersTable)
        .set({
          balance: sql`${usersTable.balance} - ${amountNum.toFixed(2)}`,
          updatedAt: new Date(),
        })
        .where(eq(usersTable.id, userId));

      if (!isAdmin) {
        await tx
          .update(usersTable)
          .set({
            balance: sql`${usersTable.balance} + ${amountNum.toFixed(2)}`,
            updatedAt: new Date(),
          })
          .where(eq(usersTable.id, sender.id));
      }
    });

    res.json({
      message: `تم إنقاص ${amountNum.toFixed(2)} DA من رصيد ${target.name} بنجاح`,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to deduct balance");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
