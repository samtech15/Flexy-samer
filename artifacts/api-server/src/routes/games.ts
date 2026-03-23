import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, gameProductsTable, gamePurchasesTable, transactionsTable, notificationsTable } from "@workspace/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID, randomBytes } from "crypto";
import { z } from "zod";
import { requireAuth, requireRole, type AuthenticatedRequest, syncWalletBalance } from "../lib/auth";
import { creditCommission } from "./flexy";

const router: IRouter = Router();

const createGameProductSchema = z.object({
  name: z.string().min(1),
  game: z.enum(["freefire", "pubg", "steam"]),
  price: z.number().positive(),
  description: z.string().optional(),
});

const updateGameProductSchema = z.object({
  name: z.string().min(1).optional(),
  price: z.number().positive().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

const gamePurchaseSchema = z.object({
  productId: z.string().min(1),
  playerId: z.string().optional(),
});

function generateCode(): string {
  return randomBytes(8).toString("hex").toUpperCase();
}

router.get("/games/products", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { game } = req.query as { game?: string };

    let products = await db
      .select()
      .from(gameProductsTable)
      .where(eq(gameProductsTable.isActive, true));

    if (game) {
      products = products.filter((p) => p.game === game);
    }

    res.json({ products });
  } catch (err) {
    req.log.error({ err }, "Failed to list game products");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/games/products", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createGameProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, game, price, description } = parsed.data;

    const [product] = await db.insert(gameProductsTable).values({
      id: randomUUID(),
      name,
      game,
      price: price.toFixed(2),
      description,
      isActive: true,
    }).returning();

    res.status(201).json(product);
  } catch (err) {
    req.log.error({ err }, "Failed to create game product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/games/products/:id", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const parsed = updateGameProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, price, description, isActive } = parsed.data;

    const updateData: Partial<typeof gameProductsTable.$inferInsert> = {};
    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = price.toFixed(2);
    if (description !== undefined) updateData.description = description;
    if (isActive !== undefined) updateData.isActive = isActive;

    const [updated] = await db
      .update(gameProductsTable)
      .set(updateData)
      .where(eq(gameProductsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update game product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/games/products/:id", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    await db.update(gameProductsTable).set({ isActive: false }).where(eq(gameProductsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete game product");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/games/purchase", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const parsed = gamePurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { productId, playerId } = parsed.data;

    const [product] = await db.select().from(gameProductsTable).where(eq(gameProductsTable.id, productId)).limit(1);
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

    const [purchase] = await db.insert(gamePurchasesTable).values({
      id: randomUUID(),
      userId: user.id,
      productId,
      code: generateCode(),
      playerId: playerId ?? null,
    }).returning();

    const txId = randomUUID();
    await db.insert(transactionsTable).values({
      id: txId,
      userId: user.id,
      type: "game_topup",
      amount: (-price).toFixed(2),
      status: "completed",
      description: `${product.game.toUpperCase()}: ${product.name}`,
    });

    await db.insert(notificationsTable).values({
      id: randomUUID(),
      userId: user.id,
      type: "transaction",
      title: "Top-up jeu activé",
      message: `${product.name} (${product.game}) - Code: ${purchase.code}`,
      isRead: false,
    });

    await creditCommission(user.id, price, txId);

    res.json({ ...purchase, product });
  } catch (err) {
    req.log.error({ err }, "Failed to purchase game");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/games/purchases", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const purchases = await db
      .select()
      .from(gamePurchasesTable)
      .where(eq(gamePurchasesTable.userId, req.user!.id))
      .orderBy(desc(gamePurchasesTable.createdAt));

    const purchasesWithProducts = await Promise.all(
      purchases.map(async (p) => {
        const [product] = await db.select().from(gameProductsTable).where(eq(gameProductsTable.id, p.productId)).limit(1);
        return { ...p, product };
      }),
    );

    res.json({ purchases: purchasesWithProducts });
  } catch (err) {
    req.log.error({ err }, "Failed to list game purchases");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
