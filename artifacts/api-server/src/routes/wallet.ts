import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, notificationsTable, walletsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

const topupSchema = z.object({
  userId: z.string().min(1),
  amount: z.number().positive(),
  description: z.string().optional(),
});

router.get("/wallet/balance", requireAuth, async (req: AuthenticatedRequest, res) => {
  res.json({
    userId: req.user!.id,
    balance: req.user!.balance,
  });
});

router.post("/wallet/topup", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = topupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }

    const { userId, amount, description } = parsed.data;

    const [targetUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!targetUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const newBalance = parseFloat(targetUser.balance) + amount;

    await db
      .update(usersTable)
      .set({ balance: newBalance.toFixed(2), updatedAt: new Date() })
      .where(eq(usersTable.id, userId));

    await db
      .insert(walletsTable)
      .values({ id: randomUUID(), userId, balance: newBalance.toFixed(2) })
      .onConflictDoUpdate({
        target: walletsTable.userId,
        set: { balance: newBalance.toFixed(2), updatedAt: new Date() },
      });

    await db.insert(transactionsTable).values({
      id: randomUUID(),
      userId,
      type: "wallet_topup",
      amount: amount.toFixed(2),
      status: "completed",
      description: description ?? `Wallet top-up by admin`,
    });

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId,
      type: "transaction",
      title: "Wallet rechargé",
      message: `Votre portefeuille a été rechargé de ${amount.toFixed(2)} DA`,
      isRead: false,
    });

    res.json({
      userId,
      balance: newBalance.toFixed(2),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to top up wallet");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/wallet/transactions", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { page = "1", limit = "20", type } = req.query as Record<string, string>;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    let transactions = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, user.id))
      .orderBy(desc(transactionsTable.createdAt))
      .limit(limitNum)
      .offset(offset);

    if (type) {
      transactions = transactions.filter((t) => t.type === type);
    }

    res.json({
      transactions,
      total: transactions.length,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get transactions");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
