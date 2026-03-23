import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, commissionsTable, transactionsTable } from "@workspace/db/schema";
import { eq, sum, count, and, gte, desc } from "drizzle-orm";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/commissions", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;

    const commissions = await db
      .select()
      .from(commissionsTable)
      .where(eq(commissionsTable.wholesaleId, user.id))
      .orderBy(desc(commissionsTable.createdAt));

    const commissionsWithUsers = await Promise.all(
      commissions.map(async (c) => {
        const [retailUser] = await db.select().from(usersTable).where(eq(usersTable.id, c.retailId)).limit(1);
        return { ...c, retailUser };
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

    const totalResult = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(eq(commissionsTable.wholesaleId, user.id));

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());

    const monthResult = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(and(eq(commissionsTable.wholesaleId, user.id), gte(commissionsTable.createdAt, startOfMonth)));

    const weekResult = await db
      .select({ total: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(and(eq(commissionsTable.wholesaleId, user.id), gte(commissionsTable.createdAt, startOfWeek)));

    const retailCount = await db
      .select({ count: count() })
      .from(usersTable)
      .where(eq(usersTable.referredBy, user.id));

    const freshUser = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);

    res.json({
      totalEarned: totalResult[0].total ?? "0",
      thisMonth: monthResult[0].total ?? "0",
      thisWeek: weekResult[0].total ?? "0",
      retailCount: retailCount[0].count,
      currentRate: freshUser[0]?.commissionRate ?? "2",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get commission stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/commissions/retail-users", requireAuth, requireRole("wholesale", "admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;

    const retailUsers = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referredBy, user.id));

    res.json({
      users: retailUsers,
      total: retailUsers.length,
      page: 1,
      limit: 100,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get retail users");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
