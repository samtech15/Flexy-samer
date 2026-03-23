import { type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { usersTable, walletsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { randomBytes, randomUUID } from "crypto";

// Auth trust boundary: In the Replit deployment environment, the API server is
// bound to an internal port and is only reachable through Replit's reverse proxy.
// Replit injects x-replit-user-id and x-replit-user-name after verifying the
// user session using their OpenID Connect flow. These headers are safe to trust
// within this Replit-managed proxy context. In a non-Replit deployment, you would
// need to replace this with session-cookie-based verification or JWT validation.

export interface AuthenticatedRequest extends Request {
  user?: typeof usersTable.$inferSelect;
}

function generateReferralCode(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
  const rand = randomBytes(3).toString("hex");
  return `${base}${rand}`;
}

export async function getOrCreateUser(replitUser: {
  id: string;
  name: string;
}): Promise<typeof usersTable.$inferSelect> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, replitUser.id))
    .limit(1);

  if (existing) {
    return existing;
  }

  const referralCode = generateReferralCode(replitUser.name);
  const email = `replit-${replitUser.id}@replit.user`;

  const [newUser] = await db
    .insert(usersTable)
    .values({
      id: replitUser.id,
      name: replitUser.name,
      email,
      role: "retail",
      balance: "0",
      referralCode,
      commissionRate: "2",
      isActive: true,
      profileComplete: false,
    })
    .returning();

  return newUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const replitUserId = req.headers["x-replit-user-id"] as string | undefined;
  const replitUserName = req.headers["x-replit-user-name"] as string | undefined;

  if (!replitUserId || !replitUserName) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }

  try {
    const user = await getOrCreateUser({
      id: replitUserId,
      name: replitUserName,
    });

    req.user = user;
    next();
  } catch (err) {
    req.log.error({ err }, "Failed to get or create user");
    res.status(500).json({ error: "Internal server error" });
  }
}

export function requireRole(...roles: string[]) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden", message: "Insufficient permissions" });
      return;
    }
    next();
  };
}

export function getStaticCommissionRate(monthlyVolume: number): number {
  if (monthlyVolume < 10000) return 2;
  if (monthlyVolume < 50000) return 2.5;
  if (monthlyVolume < 100000) return 3;
  if (monthlyVolume < 200000) return 4;
  return 5;
}

export async function syncWalletBalance(userId: string, newBalance: string): Promise<void> {
  await db
    .insert(walletsTable)
    .values({ id: randomUUID(), userId, balance: newBalance })
    .onConflictDoUpdate({
      target: walletsTable.userId,
      set: { balance: newBalance, updatedAt: new Date() },
    });
}

export { generateReferralCode };
