import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, walletsTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import { requireAuth, requireRole, generateReferralCode, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["admin", "wholesale", "retail"]).optional(),
  commissionRate: z.string().optional(),
  isActive: z.boolean().optional(),
});

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["admin", "wholesale", "retail"]).optional().default("retail"),
  commissionRate: z.string().optional().default("2"),
});

router.get("/users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { role, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    const conditions = role ? eq(usersTable.role, role as typeof usersTable.$inferSelect.role) : undefined;

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(conditions);

    const users = await db
      .select()
      .from(usersTable)
      .where(conditions)
      .limit(limitNum)
      .offset(offset);

    res.json({
      users,
      total: countResult?.count ?? users.length,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, email, role, commissionRate } = parsed.data;

    const referralCode = generateReferralCode(name);
    const id = `manual-${randomUUID().slice(0, 8)}`;

    const [newUser] = await db.insert(usersTable).values({
      id,
      name,
      email,
      role,
      balance: "0",
      referralCode,
      commissionRate: commissionRate ?? "2",
      isActive: true,
      profileComplete: true,
    }).returning();

    await db.insert(walletsTable).values({
      id: randomUUID(),
      userId: id,
      balance: "0",
    }).onConflictDoNothing();

    res.status(201).json(newUser);
  } catch (err) {
    req.log.error({ err }, "Failed to create user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (user.role !== "admin" && user.id !== id) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const [found] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!found) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(found);
  } catch (err) {
    req.log.error({ err }, "Failed to get user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const id = String(req.params.id);

    if (user.role !== "admin" && user.id !== id) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.message });
      return;
    }
    const { name, role, commissionRate, isActive } = parsed.data;

    const updateData: Partial<typeof usersTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (name !== undefined) updateData.name = name;
    if (user.role === "admin") {
      if (role !== undefined) updateData.role = role;
      if (commissionRate !== undefined) updateData.commissionRate = commissionRate;
      if (isActive !== undefined) updateData.isActive = isActive;
    }

    const [updated] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:id", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const requestingUser = req.user!;
    const id = String(req.params.id);

    if (requestingUser.id === id) {
      res.status(400).json({ error: "Cannot delete your own account" });
      return;
    }

    await db
      .update(usersTable)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete user");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
