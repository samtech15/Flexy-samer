import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, flexyRechargesTable, transactionsTable, notificationsTable, commissionsTable, flexyCardInventoryTable, flexyCardPurchasesTable } from "@workspace/db/schema";
import { eq, desc, sum, gte, and, sql, count, isNull } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest, getStaticCommissionRate, syncWalletBalance } from "../lib/auth";

const router: IRouter = Router();

const flexyRechargeSchema = z.object({
  operator: z.enum(["mobilis", "djezzy", "ooredoo"]),
  phoneNumber: z.string().min(9).max(15),
  amount: z.number().positive(),
});

const VALID_OPERATORS = ["mobilis", "djezzy", "ooredoo", "idoom"];
const VALID_DENOMINATIONS = [100, 500, 1000, 1500, 2000];

export const COST_PRICES = {
  flexy: { 100: 98, 500: 480, 1000: 950, 2000: 1950 } as Record<number, number>,
  cards_mobile: { 100: 98, 500: 480, 1000: 950, 2000: 1950 } as Record<number, number>,
  idoom_cards: { 500: 480, 1000: 970, 1500: 1450, 2000: 1950 } as Record<number, number>,
  idoom_direct: { 500: 480, 1000: 980, 2000: 1950 } as Record<number, number>,
};

export const FACE_PRICES = {
  flexy: { 100: 100, 500: 500, 1000: 1000, 2000: 2000 } as Record<number, number>,
  cards_mobile: { 100: 100, 500: 500, 1000: 1000, 2000: 2000 } as Record<number, number>,
  idoom_cards: { 500: 500, 1000: 1000, 1500: 1500, 2000: 2000 } as Record<number, number>,
  idoom_direct: { 500: 500, 1000: 1000, 2000: 2000 } as Record<number, number>,
};

function getCostPrice(serviceType: keyof typeof COST_PRICES, denomination: number, user: typeof usersTable.$inferSelect, wholesale?: typeof usersTable.$inferSelect): number {
  const costPrices = COST_PRICES[serviceType];
  const baseCost = costPrices[denomination] ?? denomination;

  if (user.role === "wholesale") return baseCost;

  if (user.role === "retail" && wholesale) {
    const config = wholesale.retailPriceConfig as Record<string, Record<string, number>> | null;
    const retailPrices = config?.[serviceType] as Record<string, number> | undefined;
    const retailPrice = retailPrices?.[String(denomination)];
    if (retailPrice !== undefined && retailPrice > 0) return retailPrice;
    return denomination;
  }

  return denomination;
}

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

    let wholesale: typeof usersTable.$inferSelect | undefined;
    if (user.role === "retail" && user.referredBy) {
      const [ws] = await db.select().from(usersTable).where(eq(usersTable.id, user.referredBy)).limit(1);
      wholesale = ws;
    }

    const chargedAmount = getCostPrice("flexy", amount, user, wholesale);
    const profit = amount - chargedAmount;

    const [freshUser] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);
    const currentBalance = parseFloat(freshUser.balance);
    if (currentBalance < chargedAmount) {
      res.status(400).json({ error: "Insufficient balance", message: `رصيد غير كافٍ. رصيدك: ${currentBalance.toFixed(2)} DA، تحتاج: ${chargedAmount.toFixed(2)} DA` });
      return;
    }

    const newBalance = currentBalance - chargedAmount;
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
      amount: (-chargedAmount).toFixed(2),
      status: "completed",
      description: `فليكسي ${operator} - ${phoneNumber} (${amount} DA)`,
      metadata: JSON.stringify({ face_value: amount, cost_price: chargedAmount, profit }),
    });

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId: user.id,
      type: "transaction",
      title: "تم تنفيذ شحن فليكسي",
      message: `تم شحن ${amount} DA إلى ${phoneNumber} (${operator})`,
      isRead: false,
    });

    if (newBalance < 1000) {
      await db.insert(notificationsTable).values({
        id: randomUUID(),
        userId: user.id,
        type: "low_balance",
        title: "رصيد منخفض",
        message: `رصيدك منخفض: ${newBalance.toFixed(2)} DA`,
        isRead: false,
      });
    }

    if (user.role === "retail" && wholesale) {
      const wholesaleProfit = chargedAmount - (COST_PRICES.flexy[amount] ?? amount);
      if (wholesaleProfit > 0) {
        const wholesaleNewBal = parseFloat(wholesale.balance) + wholesaleProfit;
        await db.update(usersTable).set({ balance: wholesaleNewBal.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, wholesale.id));
        await syncWalletBalance(wholesale.id, wholesaleNewBal.toFixed(2));
        await db.insert(transactionsTable).values({
          id: randomUUID(),
          userId: wholesale.id,
          type: "commission_credit",
          amount: wholesaleProfit.toFixed(2),
          status: "completed",
          description: `هامش ربح فليكسي ${operator} ${amount} DA من تاجر التجزئة`,
          metadata: JSON.stringify({ retail_user_id: user.id, face_value: amount, retail_price: chargedAmount, cost_price: COST_PRICES.flexy[amount] }),
        });
      }
    }

    await creditCommission(user.id, chargedAmount, txId);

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

router.get("/flexy/cards/availability", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const rows = await db.execute(
      sql`SELECT operator, denomination::numeric::integer as denomination, COUNT(*) FILTER (WHERE is_used = false) as available_count
          FROM flexy_card_inventory
          GROUP BY operator, denomination
          ORDER BY operator, denomination`
    );

    const groups: Array<{ operator: string; denomination: number; availableCount: number }> = 
      (rows.rows as Array<{ operator: string; denomination: number; available_count: string }>).map((r) => ({
        operator: r.operator,
        denomination: Number(r.denomination),
        availableCount: parseInt(String(r.available_count ?? "0")),
      }));

    res.json({ groups });
  } catch (err) {
    req.log.error({ err }, "Failed to get card availability");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/flexy/cards/purchase", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const denomRaw = req.body?.denomination;
    const denomination = typeof denomRaw === "string" ? parseFloat(denomRaw) : Number(denomRaw);
    const operator = req.body?.operator as string;

    if (!operator || !VALID_OPERATORS.includes(operator)) {
      res.status(400).json({ error: "Invalid operator", message: "المتعامل غير صحيح" });
      return;
    }
    if (!denomination || !VALID_DENOMINATIONS.includes(denomination)) {
      res.status(400).json({ error: "Invalid denomination", message: "الفئة غير صحيحة" });
      return;
    }

    const [freshUser] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!freshUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    let wholesale: typeof usersTable.$inferSelect | undefined;
    if (freshUser.role === "retail" && freshUser.referredBy) {
      const [ws] = await db.select().from(usersTable).where(eq(usersTable.id, freshUser.referredBy)).limit(1);
      wholesale = ws;
    }

    const serviceType = operator === "idoom" ? "idoom_cards" : "cards_mobile";
    const chargedAmount = getCostPrice(serviceType, denomination, freshUser, wholesale);
    const profit = denomination - chargedAmount;

    const currentBalance = parseFloat(freshUser.balance);
    if (currentBalance < chargedAmount) {
      res.status(400).json({ error: "Insufficient balance", message: `رصيد غير كافٍ. رصيدك: ${currentBalance.toFixed(2)} DA، تحتاج: ${chargedAmount.toFixed(2)} DA` });
      return;
    }

    const [availableCard] = await db
      .select()
      .from(flexyCardInventoryTable)
      .where(
        and(
          eq(flexyCardInventoryTable.operator, operator),
          eq(flexyCardInventoryTable.denomination, String(denomination)),
          eq(flexyCardInventoryTable.isUsed, false)
        )
      )
      .limit(1);

    if (!availableCard) {
      res.status(404).json({ error: "No cards available", message: "لا توجد بطاقات متاحة لهذه الفئة حالياً. يرجى المحاولة لاحقاً." });
      return;
    }

    const newBalance = currentBalance - chargedAmount;
    const purchaseId = randomUUID();
    const txId = randomUUID();

    const [purchase] = await db.transaction(async (tx) => {
      await tx.update(usersTable).set({ balance: newBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, userId));

      await tx.update(flexyCardInventoryTable).set({
        isUsed: true,
        usedBy: userId,
        usedAt: new Date(),
      }).where(eq(flexyCardInventoryTable.id, availableCard.id));

      const [newPurchase] = await tx.insert(flexyCardPurchasesTable).values({
        id: purchaseId,
        userId,
        cardId: availableCard.id,
        operator,
        denomination: String(denomination),
        code: availableCard.code,
        amountPaid: chargedAmount.toFixed(2),
      }).returning();

      await tx.insert(transactionsTable).values({
        id: txId,
        userId,
        type: "flexy_card_purchase",
        amount: (-chargedAmount).toFixed(2),
        status: "completed",
        description: `بطاقة ${operator} ${denomination} DA`,
        metadata: JSON.stringify({ face_value: denomination, cost_price: chargedAmount, profit }),
      });

      return [newPurchase];
    });

    await syncWalletBalance(userId, newBalance.toFixed(2));

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId,
      type: "transaction",
      title: "تم شراء البطاقة",
      message: `تم شراء بطاقة ${operator} بقيمة ${denomination} DA بنجاح`,
      isRead: false,
    });

    if (newBalance < 1000) {
      await db.insert(notificationsTable).values({
        id: randomUUID(),
        userId,
        type: "low_balance",
        title: "رصيد منخفض",
        message: `رصيدك منخفض: ${newBalance.toFixed(2)} DA`,
        isRead: false,
      });
    }

    if (freshUser.role === "retail" && wholesale) {
      const costForOp = (COST_PRICES as Record<string, Record<number, number>>)[serviceType]?.[denomination] ?? denomination;
      const wholesaleProfit = chargedAmount - costForOp;
      if (wholesaleProfit > 0) {
        const wholesaleNewBal = parseFloat(wholesale.balance) + wholesaleProfit;
        await db.update(usersTable).set({ balance: wholesaleNewBal.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, wholesale.id));
        await syncWalletBalance(wholesale.id, wholesaleNewBal.toFixed(2));
        await db.insert(transactionsTable).values({
          id: randomUUID(),
          userId: wholesale.id,
          type: "commission_credit",
          amount: wholesaleProfit.toFixed(2),
          status: "completed",
          description: `هامش ربح بطاقة ${operator} ${denomination} DA من تاجر التجزئة`,
        });
      }
    }

    await creditCommission(userId, chargedAmount, txId);

    res.json({
      purchase,
      code: availableCard.code,
      newBalance: newBalance.toFixed(2),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to purchase flexy card");
    res.status(500).json({ error: "Internal server error", message: "حدث خطأ في الخادم، يرجى المحاولة مرة أخرى" });
  }
});

router.get("/flexy/cards/my-purchases", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const purchases = await db
      .select()
      .from(flexyCardPurchasesTable)
      .where(eq(flexyCardPurchasesTable.userId, req.user!.id))
      .orderBy(desc(flexyCardPurchasesTable.createdAt));

    res.json({ purchases });
  } catch (err) {
    req.log.error({ err }, "Failed to get card purchases");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/flexy-cards", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { operator, denomination, status } = req.query as { operator?: string; denomination?: string; status?: string };

    let query = db.select().from(flexyCardInventoryTable).$dynamic();

    const conditions = [];
    if (operator) conditions.push(eq(flexyCardInventoryTable.operator, operator));
    if (denomination) conditions.push(eq(flexyCardInventoryTable.denomination, denomination));
    if (status === "available") conditions.push(eq(flexyCardInventoryTable.isUsed, false));
    if (status === "used") conditions.push(eq(flexyCardInventoryTable.isUsed, true));

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const cards = await query.orderBy(desc(flexyCardInventoryTable.createdAt));

    res.json({ cards, total: cards.length });
  } catch (err) {
    req.log.error({ err }, "Failed to list flexy cards");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/flexy-cards", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { operator, denomination, codes } = req.body as { operator: string; denomination: number; codes: string[] };

    if (!VALID_OPERATORS.includes(operator)) {
      res.status(400).json({ error: "Invalid operator" });
      return;
    }
    if (!VALID_DENOMINATIONS.includes(denomination)) {
      res.status(400).json({ error: "Invalid denomination" });
      return;
    }
    if (!Array.isArray(codes) || codes.length === 0) {
      res.status(400).json({ error: "Codes array is required" });
      return;
    }

    const cleanCodes = codes.map((c) => c.trim()).filter(Boolean);
    if (cleanCodes.length === 0) {
      res.status(400).json({ error: "No valid codes provided" });
      return;
    }

    const inserted = await db.insert(flexyCardInventoryTable).values(
      cleanCodes.map((code) => ({
        id: randomUUID(),
        operator,
        denomination: String(denomination),
        code,
        isUsed: false,
        addedBy: req.user!.id,
      }))
    ).returning();

    res.json({ inserted: inserted.length, cards: inserted });
  } catch (err) {
    req.log.error({ err }, "Failed to add flexy cards");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/flexy-cards/:cardId", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { cardId } = req.params;

    const [card] = await db.select().from(flexyCardInventoryTable).where(eq(flexyCardInventoryTable.id, cardId)).limit(1);
    if (!card) {
      res.status(404).json({ error: "Card not found" });
      return;
    }
    if (card.isUsed) {
      res.status(400).json({ error: "Cannot delete used card", message: "لا يمكن حذف بطاقة مستخدمة" });
      return;
    }

    await db.delete(flexyCardInventoryTable).where(eq(flexyCardInventoryTable.id, cardId));
    res.json({ success: true, message: "تم حذف البطاقة" });
  } catch (err) {
    req.log.error({ err }, "Failed to delete flexy card");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
