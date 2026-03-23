import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, iptvProductsTable, iptvSubscriptionsTable, transactionsTable, notificationsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID, randomBytes } from "crypto";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest, syncWalletBalance } from "../lib/auth";
import { creditCommission } from "./flexy";

const router: IRouter = Router();

const createProductSchema = z.object({
  name: z.string().min(1),
  duration: z.enum(["1month", "3months", "12months"]),
  price: z.number().positive(),
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  price: z.number().positive().optional(),
  isActive: z.boolean().optional(),
});

const purchaseSchema = z.object({
  productId: z.string().min(1),
});

function generateCode(): string {
  return randomBytes(8).toString("hex").toUpperCase();
}

function getDurationMonths(duration: string): number {
  if (duration === "1month") return 1;
  if (duration === "3months") return 3;
  return 12;
}

router.get("/iptv/products", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const products = await db
      .select()
      .from(iptvProductsTable)
      .where(eq(iptvProductsTable.isActive, true))
      .orderBy(iptvProductsTable.createdAt);

    res.json({ products });
  } catch (err) {
    req.log.error({ err }, "Failed to list IPTV products");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/iptv/products", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, duration, price } = parsed.data;

    const [product] = await db.insert(iptvProductsTable).values({
      id: randomUUID(),
      name,
      duration,
      price: price.toFixed(2),
      isActive: true,
    }).returning();

    res.status(201).json(product);
  } catch (err) {
    req.log.error({ err }, "Failed to create IPTV product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/iptv/products/:id", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, price, isActive } = parsed.data;

    const updateData: Partial<typeof iptvProductsTable.$inferInsert> = {};
    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = price.toFixed(2);
    if (isActive !== undefined) updateData.isActive = isActive;

    const [updated] = await db
      .update(iptvProductsTable)
      .set(updateData)
      .where(eq(iptvProductsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update IPTV product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/iptv/products/:id", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    await db.update(iptvProductsTable).set({ isActive: false }).where(eq(iptvProductsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete IPTV product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/iptv/purchase", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const parsed = purchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { productId } = parsed.data;

    const [product] = await db.select().from(iptvProductsTable).where(eq(iptvProductsTable.id, productId)).limit(1);
    if (!product || !product.isActive) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const price = parseFloat(product.price);
    const balance = parseFloat(user.balance);

    if (balance < price) {
      res.status(400).json({ error: "Insufficient balance", message: `Balance: ${balance} DA, Required: ${price} DA` });
      return;
    }

    const newBalance = balance - price;
    await db.update(usersTable).set({ balance: newBalance.toFixed(2), updatedAt: new Date() }).where(eq(usersTable.id, user.id));
    await syncWalletBalance(user.id, newBalance.toFixed(2));

    const months = getDurationMonths(product.duration);
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + months);

    const [subscription] = await db.insert(iptvSubscriptionsTable).values({
      id: randomUUID(),
      userId: user.id,
      productId,
      code: generateCode(),
      activatedAt: new Date(),
      expiresAt,
    }).returning();

    const txId = randomUUID();
    await db.insert(transactionsTable).values({
      id: txId,
      userId: user.id,
      type: "iptv_purchase",
      amount: (-price).toFixed(2),
      status: "completed",
      description: `IPTV: ${product.name}`,
    });

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId: user.id,
      type: "transaction",
      title: "Abonnement IPTV activé",
      message: `Abonnement ${product.name} activé. Code: ${subscription.code}`,
      isRead: false,
    });

    await creditCommission(user.id, price, txId);

    res.json({ ...subscription, product });
  } catch (err) {
    req.log.error({ err }, "Failed to purchase IPTV");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/iptv/subscriptions", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const subs = await db
      .select()
      .from(iptvSubscriptionsTable)
      .where(eq(iptvSubscriptionsTable.userId, req.user!.id))
      .orderBy(desc(iptvSubscriptionsTable.createdAt));

    const subsWithProducts = await Promise.all(
      subs.map(async (sub) => {
        const [product] = await db.select().from(iptvProductsTable).where(eq(iptvProductsTable.id, sub.productId)).limit(1);
        return { ...sub, product };
      }),
    );

    res.json({ subscriptions: subsWithProducts });
  } catch (err) {
    req.log.error({ err }, "Failed to list IPTV subscriptions");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
