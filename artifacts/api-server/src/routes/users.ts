import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRole, type AuthenticatedRequest } from "../lib/auth";

const router: IRouter = Router();

router.get("/users", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res) => {
  try {
    const { role, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    let query = db.select().from(usersTable);

    const users = await query.limit(limitNum).offset(offset);

    const filteredUsers = role
      ? users.filter((u) => u.role === role)
      : users;

    res.json({
      users: filteredUsers,
      total: filteredUsers.length,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    if (user.role !== "admin" && user.id !== id) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const found = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (found.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(found[0]);
  } catch (err) {
    req.log.error({ err }, "Failed to get user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const { name, role, commissionRate, isActive } = req.body as {
      name?: string;
      role?: "admin" | "wholesale" | "retail";
      commissionRate?: string;
      isActive?: boolean;
    };

    if (user.role !== "admin" && user.id !== id) {
      return res.status(403).json({ error: "Forbidden" });
    }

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

export default router;
