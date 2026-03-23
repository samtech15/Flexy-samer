import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, desc, gte, and, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

const registerSchema = z.object({
  role: z.enum(["wholesale", "retail"]).optional().default("retail"),
  referralCode: z.string().nullable().optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
});

router.get("/auth/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json(req.user);
});

router.post("/auth/register", requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.message });
    return;
  }

  const user = req.user!;
  const { role, referralCode } = parsed.data;

  const updateData: Partial<typeof usersTable.$inferInsert> = {
    profileComplete: true,
    updatedAt: new Date(),
  };

  if (role === "wholesale" && user.role !== "admin") {
    updateData.role = "wholesale";
  }

  if (referralCode && !user.referredBy) {
    const [referrer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);

    if (referrer && referrer.role === "wholesale" && referrer.id !== user.id) {
      updateData.referredBy = referrer.id;
    }
  }

  await db.update(usersTable).set(updateData).where(eq(usersTable.id, user.id));

  const [updatedUser] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, user.id))
    .limit(1);

  res.json(updatedUser ?? user);
});

router.patch("/auth/profile", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.message });
    return;
  }
  const { name } = parsed.data;
  const updateData: Partial<typeof usersTable.$inferInsert> = { updatedAt: new Date() };
  if (name !== undefined) updateData.name = name;

  const [updated] = await db
    .update(usersTable)
    .set(updateData)
    .where(eq(usersTable.id, user.id))
    .returning();

  res.json(updated ?? user);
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
    const isAdmin = user.role === "admin";

    const recentTransactions = isAdmin
      ? await db.select().from(transactionsTable).orderBy(desc(transactionsTable.createdAt)).limit(5)
      : await db.select().from(transactionsTable).where(eq(transactionsTable.userId, user.id)).orderBy(desc(transactionsTable.createdAt)).limit(5);

    const [{ txCount }] = isAdmin
      ? await db.select({ txCount: count() }).from(transactionsTable)
      : await db.select({ txCount: count() }).from(transactionsTable).where(eq(transactionsTable.userId, user.id));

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

      const baseConditions = [
        gte(transactionsTable.createdAt, start),
        sql`${transactionsTable.createdAt} < ${end}`,
      ];

      if (!isAdmin) {
        baseConditions.push(eq(transactionsTable.userId, user.id) as ReturnType<typeof eq>);
      }

      const [{ total }] = await db
        .select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(and(...baseConditions));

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
