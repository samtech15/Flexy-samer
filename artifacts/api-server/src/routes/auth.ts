import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, desc, gte, and, sql } from "drizzle-orm";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/auth/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json(req.user);
});

router.post("/auth/register", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const { referralCode, role } = req.body as { referralCode?: string; role?: string };

  if (role === "wholesale" && user.role === "retail") {
    await db
      .update(usersTable)
      .set({ role: "wholesale", updatedAt: new Date() })
      .where(eq(usersTable.id, user.id));
  }

  if (referralCode && !user.referredBy) {
    const [referrer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);

    if (referrer && referrer.role === "wholesale" && referrer.id !== user.id) {
      await db
        .update(usersTable)
        .set({ referredBy: referrer.id, updatedAt: new Date() })
        .where(eq(usersTable.id, user.id));
    }
  }

  const [updatedUser] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, user.id))
    .limit(1);

  res.json(updatedUser ?? user);
});

router.get("/auth/login", (req, res) => {
  const returnUrl = (req.query.return as string) || "/";
  res.redirect(`/__replauthredirect?return_uri=${encodeURIComponent(returnUrl)}`);
});

router.post("/auth/logout", (_req, res) => {
  res.json({ success: true });
});

router.get("/dashboard/stats", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;

  try {
    let txQuery = db.select().from(transactionsTable).orderBy(desc(transactionsTable.createdAt)).limit(5);
    let txCountQuery = db.select({ txCount: count() }).from(transactionsTable);

    const isAdmin = user.role === "admin";

    if (!isAdmin) {
      txQuery = txQuery.where(eq(transactionsTable.userId, user.id)) as typeof txQuery;
      txCountQuery = txCountQuery.where(eq(transactionsTable.userId, user.id)) as typeof txCountQuery;
    }

    const recentTransactions = await txQuery;
    const [{ txCount }] = await txCountQuery;

    let totalCommissions = "0";
    let totalUsers = 0;

    if (isAdmin) {
      const [{ userCount }] = await db.select({ userCount: count() }).from(usersTable);
      totalUsers = userCount;

      const [commSum] = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable);
      totalCommissions = commSum.total ?? "0";
    } else if (user.role === "wholesale") {
      const [{ retailCount }] = await db
        .select({ retailCount: count() })
        .from(usersTable)
        .where(eq(usersTable.referredBy, user.id));
      totalUsers = retailCount;

      const [commSum] = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable)
        .where(eq(commissionsTable.wholesaleId, user.id));
      totalCommissions = commSum.total ?? "0";
    }

    const now = new Date();
    const monthlyData: { month: string; amount: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleString("default", { month: "short" });

      const conditions = [
        gte(transactionsTable.createdAt, start),
        sql`${transactionsTable.createdAt} < ${end}`,
      ];

      if (!isAdmin) {
        conditions.push(eq(transactionsTable.userId, user.id) as ReturnType<typeof eq>);
      }

      const [{ total }] = await db
        .select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(and(...conditions));

      monthlyData.push({ month: label, amount: parseFloat(total ?? "0") });
    }

    res.json({
      totalBalance: user.balance,
      totalTransactions: txCount,
      totalCommissions,
      totalUsers,
      recentTransactions,
      monthlyData,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
