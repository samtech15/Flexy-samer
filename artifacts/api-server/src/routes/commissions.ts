import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, and, gte, desc, isNotNull } from "drizzle-orm";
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
