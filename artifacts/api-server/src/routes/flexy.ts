import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, flexyRechargesTable, transactionsTable, notificationsTable, commissionsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, type AuthenticatedRequest, calculateCommissionRate } from "../lib/auth";

const router: IRouter = Router();

async function creditCommission(userId: string, amount: number, transactionId: string): Promise<void> {
  const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (user.length === 0 || !user[0].referredBy) return;

  const wholesale = await db.select().from(usersTable).where(eq(usersTable.id, user[0].referredBy)).limit(1);
  if (wholesale.length === 0) return;

  const rate = parseFloat(wholesale[0].commissionRate);
  const commission = (amount * rate) / 100;

  if (commission <= 0) return;

  const wholesaleBalance = parseFloat(wholesale[0].balance) + commission;
  await db.update(usersTable).set({ balance: wholesaleBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, wholesale[0].id));

  await db.insert(commissionsTable).values({
    id: randomUUID(),
    wholesaleId: wholesale[0].id,
    retailId: userId,
    transactionId,
    amount: commission.toFixed(2),
    percentage: rate.toFixed(2),
  });

  await db.insert(transactionsTable).values({
    id: randomUUID(),
    userId: wholesale[0].id,
    type: "commission_credit",
    amount: commission.toFixed(2),
    status: "completed",
    description: `Commission from retail transaction`,
  });

  await db.insert(notificationsTable).values({
    id: randomUUID(),
    userId: wholesale[0].id,
    type: "commission",
    title: "Commission reçue",
    message: `Vous avez reçu une commission de ${commission.toFixed(2)} DA (${rate}%)`,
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
      return res.status(400).json({ error: "Invalid request", message: "operator, phoneNumber, and amount required" });
    }

    const validOperators = ["mobilis", "djezzy", "ooredoo"];
    if (!validOperators.includes(operator)) {
      return res.status(400).json({ error: "Invalid operator" });
    }

    const currentBalance = parseFloat(user.balance);
    if (currentBalance < amount) {
      return res.status(400).json({ error: "Insufficient balance", message: `Balance: ${currentBalance} DA, Required: ${amount} DA` });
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

export { creditCommission };
export default router;
