import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, flexyRechargesTable, transactionsTable, notificationsTable, commissionsTable } from "@workspace/db/schema";
import { eq, desc, sum, gte, and, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import { requireAuth, type AuthenticatedRequest, getStaticCommissionRate, syncWalletBalance } from "../lib/auth";

const router: IRouter = Router();

const flexyRechargeSchema = z.object({
  operator: z.enum(["mobilis", "djezzy", "ooredoo"]),
  phoneNumber: z.string().min(9).max(15),
  amount: z.number().positive(),
});

const QUALIFYING_TRANSACTION_TYPES = ["flexy_recharge", "iptv_subscription", "game_topup", "shop_sale"];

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

  const rows = await db.execute(
    sql`SELECT COALESCE(SUM(ABS(amount::numeric)), 0)::text as total
        FROM transactions
        WHERE user_id = ANY(ARRAY[${sql.join(retailIds.map((id) => sql`${id}`), sql`, `)}]::text[])
          AND type IN ('flexy_recharge', 'iptv_purchase', 'game_topup', 'shop_sale')
          AND created_at >= ${startOfMonth}`
  );

  const first = (rows.rows?.[0] ?? {}) as Record<string, unknown>;
  return parseFloat(String(first.total ?? "0"));
}

export async function creditCommission(userId: string, amount: number, transactionId: string): Promise<void> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || !user.referredBy) return;

  const [wholesale] = await db.select().from(usersTable).where(eq(usersTable.id, user.referredBy)).limit(1);
  if (!wholesale) return;

  const monthlyVol = await getMonthlyVolume(wholesale.id);
  const tieredRate = getStaticCommissionRate(monthlyVol);
  const existingRate = parseFloat(wholesale.commissionRate);
  const rate = Math.max(tieredRate, existingRate);

  const commission = (amount * rate) / 100;
  if (commission <= 0) return;

  const wholesaleBalance = parseFloat(wholesale.balance) + commission;
  await db.update(usersTable).set({ balance: wholesaleBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, wholesale.id));
  await syncWalletBalance(wholesale.id, wholesaleBalance.toFixed(2));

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
    const parsed = flexyRechargeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }

    const { operator, phoneNumber, amount } = parsed.data;

    const currentBalance = parseFloat(user.balance);
    if (currentBalance < amount) {
      res.status(400).json({ error: "Insufficient balance", message: `Balance: ${currentBalance} DA, Required: ${amount} DA` });
      return;
    }

    const newBalance = currentBalance - amount;
    await db.update(usersTable).set({ balance: newBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, user.id));
    await syncWalletBalance(user.id, newBalance.toFixed(2));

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
      amount: (-amount).toFixed(2),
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
