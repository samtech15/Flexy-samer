import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, repairTicketsTable, inventoryTable, salesTable, transactionsTable, notificationsTable } from "@workspace/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/shop/repair-tickets", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { status } = req.query as { status?: string };

    let tickets = await db
      .select()
      .from(repairTicketsTable)
      .where(eq(repairTicketsTable.userId, user.id))
      .orderBy(desc(repairTicketsTable.createdAt));

    if (status) {
      tickets = tickets.filter((t) => t.status === status);
    }

    res.json({ tickets });
  } catch (err) {
    req.log.error({ err }, "Failed to list repair tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/shop/repair-tickets", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { customerName, customerPhone, deviceModel, issue, estimatedCost, notes } = req.body as {
      customerName: string;
      customerPhone: string;
      deviceModel: string;
      issue: string;
      estimatedCost?: number;
      notes?: string;
    };

    const [ticket] = await db.insert(repairTicketsTable).values({
      id: randomUUID(),
      userId: user.id,
      customerName,
      customerPhone,
      deviceModel,
      issue,
      status: "received",
      estimatedCost: estimatedCost ? estimatedCost.toFixed(2) : null,
      notes: notes ?? null,
    }).returning();

    res.status(201).json(ticket);
  } catch (err) {
    req.log.error({ err }, "Failed to create repair ticket");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/shop/repair-tickets/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    const [ticket] = await db
      .select()
      .from(repairTicketsTable)
      .where(and(eq(repairTicketsTable.id, id), eq(repairTicketsTable.userId, user.id)))
      .limit(1);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    res.json(ticket);
  } catch (err) {
    req.log.error({ err }, "Failed to get repair ticket");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/shop/repair-tickets/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);
    const { status, estimatedCost, actualCost, notes } = req.body as {
      status?: "received" | "diagnosing" | "repairing" | "ready" | "delivered";
      estimatedCost?: number;
      actualCost?: number;
      notes?: string;
    };

    const updateData: Partial<typeof repairTicketsTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (status !== undefined) updateData.status = status;
    if (estimatedCost !== undefined) updateData.estimatedCost = estimatedCost.toFixed(2);
    if (actualCost !== undefined) updateData.actualCost = actualCost.toFixed(2);
    if (notes !== undefined) updateData.notes = notes;

    const [updated] = await db
      .update(repairTicketsTable)
      .set(updateData)
      .where(and(eq(repairTicketsTable.id, id), eq(repairTicketsTable.userId, user.id)))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update repair ticket");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/shop/inventory", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { category } = req.query as { category?: string };

    let items = await db
      .select()
      .from(inventoryTable)
      .where(and(eq(inventoryTable.userId, user.id), eq(inventoryTable.isActive, true)))
      .orderBy(desc(inventoryTable.createdAt));

    if (category) {
      items = items.filter((i) => i.category === category);
    }

    res.json({ items });
  } catch (err) {
    req.log.error({ err }, "Failed to list inventory");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/shop/inventory", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { name, category, quantity, buyPrice, sellPrice, description } = req.body as {
      name: string;
      category: "phones" | "accessories" | "spare_parts";
      quantity: number;
      buyPrice: number;
      sellPrice: number;
      description?: string;
    };

    const [item] = await db.insert(inventoryTable).values({
      id: randomUUID(),
      userId: user.id,
      name,
      category,
      quantity,
      buyPrice: buyPrice.toFixed(2),
      sellPrice: sellPrice.toFixed(2),
      description: description ?? null,
      isActive: true,
    }).returning();

    res.status(201).json(item);
  } catch (err) {
    req.log.error({ err }, "Failed to create inventory item");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/shop/inventory/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);
    const { name, quantity, buyPrice, sellPrice, description, isActive } = req.body as {
      name?: string;
      quantity?: number;
      buyPrice?: number;
      sellPrice?: number;
      description?: string;
      isActive?: boolean;
    };

    const updateData: Partial<typeof inventoryTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (name !== undefined) updateData.name = name;
    if (quantity !== undefined) updateData.quantity = quantity;
    if (buyPrice !== undefined) updateData.buyPrice = buyPrice.toFixed(2);
    if (sellPrice !== undefined) updateData.sellPrice = sellPrice.toFixed(2);
    if (description !== undefined) updateData.description = description;
    if (isActive !== undefined) updateData.isActive = isActive;

    const [updated] = await db
      .update(inventoryTable)
      .set(updateData)
      .where(and(eq(inventoryTable.id, id), eq(inventoryTable.userId, user.id)))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update inventory item");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/shop/inventory/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);
    await db.update(inventoryTable).set({ isActive: false, updatedAt: new Date() }).where(and(eq(inventoryTable.id, id), eq(inventoryTable.userId, user.id)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete inventory item");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/shop/sales", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const sales = await db
      .select()
      .from(salesTable)
      .where(eq(salesTable.userId, user.id))
      .orderBy(desc(salesTable.createdAt));

    const salesWithItems = await Promise.all(
      sales.map(async (s) => {
        const [item] = await db.select().from(inventoryTable).where(eq(inventoryTable.id, s.inventoryId)).limit(1);
        return { ...s, inventoryItem: item };
      }),
    );

    res.json({ sales: salesWithItems });
  } catch (err) {
    req.log.error({ err }, "Failed to list sales");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/shop/sales", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { inventoryId, quantity, customerName, customerPhone, notes } = req.body as {
      inventoryId: string;
      quantity: number;
      customerName?: string;
      customerPhone?: string;
      notes?: string;
    };

    const [item] = await db
      .select()
      .from(inventoryTable)
      .where(and(eq(inventoryTable.id, inventoryId), eq(inventoryTable.userId, user.id)))
      .limit(1);

    if (!item) {
      res.status(404).json({ error: "Item not found" });
      return;
    }

    if (item.quantity < quantity) {
      res.status(400).json({ error: "Insufficient stock", message: `Available: ${item.quantity}` });
      return;
    }

    const unitPrice = parseFloat(item.sellPrice);
    const totalAmount = unitPrice * quantity;

    await db.update(inventoryTable).set({ quantity: item.quantity - quantity, updatedAt: new Date() }).where(eq(inventoryTable.id, inventoryId));

    const [sale] = await db.insert(salesTable).values({
      id: randomUUID(),
      userId: user.id,
      inventoryId,
      quantity,
      unitPrice: unitPrice.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      customerName: customerName ?? null,
      customerPhone: customerPhone ?? null,
      notes: notes ?? null,
    }).returning();

    await db.insert(transactionsTable).values({
      id: randomUUID(),
      userId: user.id,
      type: "shop_sale",
      amount: totalAmount.toFixed(2),
      status: "completed",
      description: `Vente: ${item.name} x${quantity}`,
    });

    res.status(201).json({ ...sale, inventoryItem: item });
  } catch (err) {
    req.log.error({ err }, "Failed to create sale");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/shop/sales/:id/invoice", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    const [sale] = await db
      .select()
      .from(salesTable)
      .where(and(eq(salesTable.id, id), eq(salesTable.userId, user.id)))
      .limit(1);

    if (!sale) {
      res.status(404).json({ error: "Sale not found" });
      return;
    }

    const [item] = await db
      .select()
      .from(inventoryTable)
      .where(eq(inventoryTable.id, sale.inventoryId))
      .limit(1);

    const [seller] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .limit(1);

    const invoice = {
      invoiceNumber: `INV-${sale.id.slice(0, 8).toUpperCase()}`,
      saleId: sale.id,
      date: sale.createdAt,
      seller: {
        id: seller?.id ?? user.id,
        name: seller?.name ?? user.name,
        referralCode: seller?.referralCode ?? null,
      },
      customer: {
        name: sale.customerName ?? "Client",
        phone: sale.customerPhone ?? null,
      },
      item: {
        name: item?.name ?? "Produit",
        category: item?.category ?? null,
        quantity: sale.quantity,
        unitPrice: sale.unitPrice,
        totalAmount: sale.totalAmount,
      },
      notes: sale.notes,
      qrData: `INVOICE:${sale.id}|DATE:${sale.createdAt.toISOString()}|AMOUNT:${sale.totalAmount}DA`,
    };

    res.json(invoice);
  } catch (err) {
    req.log.error({ err }, "Failed to generate invoice");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
