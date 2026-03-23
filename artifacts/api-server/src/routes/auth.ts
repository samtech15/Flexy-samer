import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable, notificationsTable } from "@workspace/db/schema";
import { eq, and, sum, count } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, type AuthenticatedRequest, generateReferralCode } from "../lib/auth";

const router: IRouter = Router();

router.get("/auth/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json(req.user);
});

router.post("/auth/register", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const { referralCode } = req.body as { referralCode?: string };

  if (referralCode && !user.referredBy) {
    const referrer = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);

    if (referrer.length > 0 && referrer[0].role === "wholesale" && referrer[0].id !== user.id) {
      await db
        .update(usersTable)
        .set({ referredBy: referrer[0].id, updatedAt: new Date() })
        .where(eq(usersTable.id, user.id));

      const updatedUser = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .limit(1);

      return res.json(updatedUser[0]);
    }
  }

  res.json(user);
});

router.get("/auth/login", (req, res) => {
  const returnUrl = req.query.return as string || "/";
  res.redirect(`/__replauthredirect?return_uri=${encodeURIComponent(returnUrl)}`);
});

router.post("/auth/logout", (req, res) => {
  res.json({ success: true });
});

router.get("/dashboard/stats", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;

  try {
    const recentTransactions = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, user.id))
      .orderBy(transactionsTable.createdAt)
      .limit(5);

    const totalTransactions = await db
      .select({ count: count() })
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, user.id));

    let totalCommissions = "0";
    let totalUsers = 0;

    if (user.role === "admin") {
      const allUsers = await db.select({ count: count() }).from(usersTable);
      totalUsers = allUsers[0].count;

      const commSum = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable);
      totalCommissions = commSum[0].total ?? "0";
    } else if (user.role === "wholesale") {
      const retailUsers = await db
        .select({ count: count() })
        .from(usersTable)
        .where(eq(usersTable.referredBy, user.id));
      totalUsers = retailUsers[0].count;

      const commSum = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable)
        .where(eq(commissionsTable.wholesaleId, user.id));
      totalCommissions = commSum[0].total ?? "0";
    }

    const now = new Date();
    const monthlyData = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return {
        month: d.toLocaleString("default", { month: "short" }),
        amount: Math.floor(Math.random() * 50000),
      };
    });

    res.json({
      totalBalance: user.balance,
      totalTransactions: totalTransactions[0].count,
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
