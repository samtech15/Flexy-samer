import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, repairTicketsTable, inventoryTable, salesTable, transactionsTable, notificationsTable, invoicesTable } from "@workspace/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth";
import { creditCommission } from "./flexy";

const router: IRouter = Router();

const createTicketSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  deviceModel: z.string().min(1),
  issue: z.string().min(1),
  estimatedCost: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

const updateTicketSchema = z.object({
  status: z.enum(["received", "diagnosing", "repairing", "ready", "delivered"]).optional(),
  estimatedCost: z.number().nonnegative().optional(),
  actualCost: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

const createInventorySchema = z.object({
  name: z.string().min(1),
  category: z.enum(["phones", "accessories", "spare_parts"]).optional(),
  quantity: z.number().int().nonnegative().optional().default(0),
  buyPrice: z.number().nonnegative(),
  sellPrice: z.number().nonnegative(),
  description: z.string().optional(),
});

const updateInventorySchema = z.object({
  name: z.string().min(1).optional(),
  quantity: z.number().int().nonnegative().optional(),
  buyPrice: z.number().nonnegative().optional(),
  sellPrice: z.number().nonnegative().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

const createSaleSchema = z.object({
  inventoryId: z.string().min(1),
  quantity: z.number().int().positive(),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  notes: z.string().optional(),
});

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
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { customerName, customerPhone, deviceModel, issue, estimatedCost, notes } = parsed.data;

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
    const parsed = updateTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { status, estimatedCost, actualCost, notes } = parsed.data;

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
    const parsed = createInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, category, quantity, buyPrice, sellPrice, description } = parsed.data;

    const [item] = await db.insert(inventoryTable).values({
      id: randomUUID(),
      userId: user.id,
      name,
      category: category ?? "accessories",
      quantity: quantity ?? 0,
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
    const parsed = updateInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, quantity, buyPrice, sellPrice, description, isActive } = parsed.data;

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
    const parsed = createSaleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { inventoryId, quantity, customerName, customerPhone, notes } = parsed.data;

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

    const txId = randomUUID();
    await db.insert(transactionsTable).values({
      id: txId,
      userId: user.id,
      type: "shop_sale",
      amount: totalAmount.toFixed(2),
      status: "completed",
      description: `Vente: ${item.name} x${quantity}`,
    });

    await creditCommission(user.id, totalAmount, txId);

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

    const invoiceNumber = `INV-${sale.id.slice(0, 8).toUpperCase()}`;
    const qrData = `INVOICE:${sale.id}|DATE:${sale.createdAt.toISOString()}|AMOUNT:${sale.totalAmount}DA`;

    const [existingInvoice] = await db
      .select()
      .from(invoicesTable)
      .where(eq(invoicesTable.saleId, sale.id))
      .limit(1);

    if (!existingInvoice) {
      await db.insert(invoicesTable).values({
        id: randomUUID(),
        saleId: sale.id,
        userId: user.id,
        invoiceNumber,
        customerName: sale.customerName ?? null,
        customerPhone: sale.customerPhone ?? null,
        totalAmount: sale.totalAmount,
        qrData,
      });
    }

    const invoice = {
      invoiceNumber: existingInvoice?.invoiceNumber ?? invoiceNumber,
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
      qrData: existingInvoice?.qrData ?? qrData,
    };

    res.json(invoice);
  } catch (err) {
    req.log.error({ err }, "Failed to generate invoice");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/shop/sales/:id/invoice/pdf", requireAuth, async (req: AuthenticatedRequest, res) => {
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

    const invoiceNumber = `INV-${sale.id.slice(0, 8).toUpperCase()}`;
    const dateStr = new Date(sale.createdAt).toLocaleDateString("fr-DZ", { year: "numeric", month: "long", day: "numeric" });

    const doc = new PDFDocument({ size: "A4", margin: 50 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="facture-${invoiceNumber}.pdf"`);

    doc.pipe(res);

    doc.fontSize(22).font("Helvetica-Bold").text("SAMER FLEXY DZ", { align: "center" });
    doc.fontSize(12).font("Helvetica").text("Plateforme de services télécom & boutique mobile", { align: "center" });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#e5e7eb").stroke();
    doc.moveDown(0.5);

    doc.fontSize(20).font("Helvetica-Bold").text("FACTURE", { align: "right" });
    doc.fontSize(11).font("Helvetica").text(`N° ${invoiceNumber}`, { align: "right" });
    doc.fontSize(10).text(`Date: ${dateStr}`, { align: "right" });
    doc.moveDown(1.5);

    doc.fontSize(11).font("Helvetica-Bold").text("Vendeur:");
    doc.font("Helvetica").text(seller?.name ?? user.name);
    if (seller?.referralCode) doc.text(`Code: ${seller.referralCode}`);
    doc.moveDown(1);

    if (sale.customerName) {
      doc.font("Helvetica-Bold").text("Client:");
      doc.font("Helvetica").text(sale.customerName);
      if (sale.customerPhone) doc.text(`Tél: ${sale.customerPhone}`);
      doc.moveDown(1);
    }

    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#e5e7eb").stroke();
    doc.moveDown(0.5);

    const colX = [50, 250, 360, 455];
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text("Description", colX[0], doc.y, { width: 190 });
    doc.text("Qté", colX[1], doc.y, { width: 100 });
    doc.text("Prix unit.", colX[2], doc.y, { width: 90 });
    doc.text("Total", colX[3], doc.y, { width: 90, align: "right" });
    doc.moveDown(0.3);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#9ca3af").stroke();
    doc.moveDown(0.3);

    const itemName = item?.name ?? "Produit";
    const rowY = doc.y;
    doc.font("Helvetica").fontSize(10);
    doc.text(itemName, colX[0], rowY, { width: 190 });
    doc.text(String(sale.quantity), colX[1], rowY, { width: 100 });
    doc.text(`${parseFloat(sale.unitPrice).toFixed(2)} DA`, colX[2], rowY, { width: 90 });
    doc.text(`${parseFloat(sale.totalAmount).toFixed(2)} DA`, colX[3], rowY, { width: 90, align: "right" });
    doc.moveDown(1.5);

    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#e5e7eb").stroke();
    doc.moveDown(0.5);

    doc.font("Helvetica-Bold").fontSize(13).text(`Total TTC: ${parseFloat(sale.totalAmount).toFixed(2)} DA`, { align: "right" });
    doc.moveDown(1);

    if (sale.notes) {
      doc.font("Helvetica").fontSize(10).fillColor("#6b7280").text(`Notes: ${sale.notes}`);
      doc.moveDown(0.5);
    }

    doc.moveDown(2);
    doc.font("Helvetica").fontSize(9).fillColor("#9ca3af").text("Ce document est généré automatiquement par SAMER FLEXY DZ.", { align: "center" });

    const qrDataStr = `${invoiceNumber}|${sale.createdAt.toISOString()}|${sale.totalAmount}DA`;
    try {
      const qrBuffer = await QRCode.toBuffer(qrDataStr, { type: "png", width: 100, margin: 1 });
      const qrX = (595 - 100) / 2;
      doc.image(qrBuffer, qrX, doc.y + 8, { width: 100, height: 100 });
    } catch {
      doc.text(`Réf: ${qrDataStr}`, { align: "center" });
    }

    doc.end();
  } catch (err) {
    req.log.error({ err }, "Failed to generate PDF invoice");
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

export default router;
