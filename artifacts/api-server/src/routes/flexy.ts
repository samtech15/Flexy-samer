import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, flexyRechargesTable, transactionsTable, notificationsTable, commissionsTable } from "@workspace/db/schema";
import { eq, desc, sum, gte, and, inArray } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, type AuthenticatedRequest, getStaticCommissionRate } from "../lib/auth";

const router: IRouter = Router();

async function getMonthlyVolume(wholesaleId: string): Promise<number> {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const retailUsers = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.referredBy, wholesaleId));

  if (retailUsers.length === 0) return 0;

  const retailIds = retailUsers.map((u) => u.id);

  const [result] = await db
    .select({ total: sum(transactionsTable.amount) })
    .from(transactionsTable)
    .where(and(
      inArray(transactionsTable.userId, retailIds),
      gte(transactionsTable.createdAt, startOfMonth),
    ));

  return parseFloat(result.total ?? "0");
}

export async function creditCommission(userId: string, amount: number, transactionId: string): Promise<void> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || !user.referredBy) return;

  const [wholesale] = await db.select().from(usersTable).where(eq(usersTable.id, user.referredBy)).limit(1);
  if (!wholesale) return;

  const monthlyVol = await getMonthlyVolume(wholesale.id);
  const rate = getStaticCommissionRate(monthlyVol);

  await db
    .update(usersTable)
    .set({ commissionRate: rate.toFixed(2), updatedAt: new Date() })
    .where(eq(usersTable.id, wholesale.id));

  const commission = (amount * rate) / 100;
  if (commission <= 0) return;

  const wholesaleBalance = parseFloat(wholesale.balance) + commission;
  await db.update(usersTable).set({ balance: wholesaleBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, wholesale.id));

  await db.insert(commissionsTable).values({
    id: randomUUID(),
    wholesaleId: wholesale.id,
    retailId: userId,
    transactionId,
    amount: commission.toFixed(2),
    percentage: rate.toFixed(2),
  });

  await db.insert(transactionsTable).values({
    id: randomUUID(),
    userId: wholesale.id,
    type: "commission_credit",
    amount: commission.toFixed(2),
    status: "completed",
    description: `Commission ${rate}% de la transaction retail`,
  });

  await db.insert(notificationsTable).values({
    id: randomUUID(),
    userId: wholesale.id,
    type: "commission",
    title: "Commission reçue",
    message: `Commission de ${commission.toFixed(2)} DA (${rate}%) créditée`,
    isRead: false,
  });
}

router.post("/flexy/recharge", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { operator, phoneNumber, amount } = req.body as {
      operator: "mobilis" | "djezzy" | "ooredoo";
      phoneNumber: string;
      amount: number;
    };

    if (!operator || !phoneNumber || !amount || amount <= 0) {
      res.status(400).json({ error: "Invalid request", message: "operator, phoneNumber, and amount required" });
      return;
    }

    const validOperators = ["mobilis", "djezzy", "ooredoo"];
    if (!validOperators.includes(operator)) {
      res.status(400).json({ error: "Invalid operator" });
      return;
    }

    const currentBalance = parseFloat(user.balance);
    if (currentBalance < amount) {
      res.status(400).json({ error: "Insufficient balance", message: `Balance: ${currentBalance} DA, Required: ${amount} DA` });
      return;
    }

    const newBalance = currentBalance - amount;
    await db.update(usersTable).set({ balance: newBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, user.id));

    const rechargeId = randomUUID();
    const [recharge] = await db.insert(flexyRechargesTable).values({
      id: rechargeId,
      userId: user.id,
      operator,
      phoneNumber,
      amount: amount.toFixed(2),
      status: "completed",
    }).returning();

    const txId = randomUUID();
    await db.insert(transactionsTable).values({
      id: txId,
      userId: user.id,
      type: "flexy_recharge",
      amount: amount.toFixed(2),
      status: "completed",
      description: `Flexy ${operator} - ${phoneNumber}`,
    });

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId: user.id,
      type: "transaction",
      title: "Recharge Flexy effectuée",
      message: `Recharge de ${amount} DA vers ${phoneNumber} (${operator}) réussie`,
      isRead: false,
    });

    if (newBalance < 1000) {
      await db.insert(notificationsTable).values({
        id: randomUUID(),
        userId: user.id,
        type: "low_balance",
        title: "Solde faible",
        message: `Votre solde est faible: ${newBalance.toFixed(2)} DA`,
        isRead: false,
      });
    }

    await creditCommission(user.id, amount, txId);

    res.json(recharge);
  } catch (err) {
    req.log.error({ err }, "Failed to process flexy recharge");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/flexy/history", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const recharges = await db
      .select()
      .from(flexyRechargesTable)
      .where(eq(flexyRechargesTable.userId, req.user!.id))
      .orderBy(desc(flexyRechargesTable.createdAt));

    res.json({ recharges });
  } catch (err) {
    req.log.error({ err }, "Failed to get flexy history");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
