import * as oidcClient from "openid-client";
import crypto from "crypto";
import { type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { usersTable, walletsTable, sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

export type AuthenticatedRequest = Request & {
  user: typeof usersTable.$inferSelect;
};

export const ISSUER_URL = process.env.ISSUER_URL ?? "https://replit.com/oidc";
export const SESSION_COOKIE = "sid";
export const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

export interface SessionData {
  userId: string;
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
}

let oidcConfig: oidcClient.Configuration | null = null;

export async function getOidcConfig(): Promise<oidcClient.Configuration> {
  if (!oidcConfig) {
    oidcConfig = await oidcClient.discovery(
      new URL(ISSUER_URL),
      process.env.REPL_ID!,
    );
  }
  return oidcConfig;
}

export async function createSession(data: SessionData): Promise<string> {
  const sid = crypto.randomBytes(32).toString("hex");
  await db.insert(sessionsTable).values({
    sid,
    sess: data as unknown as Record<string, unknown>,
    expire: new Date(Date.now() + SESSION_TTL),
  });
  return sid;
}

export async function getSession(sid: string): Promise<SessionData | null> {
  const [row] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.sid, sid));

  if (!row || row.expire < new Date()) {
    if (row) await deleteSession(sid);
    return null;
  }

  return row.sess as unknown as SessionData;
}

export async function updateSession(
  sid: string,
  data: SessionData,
): Promise<void> {
  await db
    .update(sessionsTable)
    .set({
      sess: data as unknown as Record<string, unknown>,
      expire: new Date(Date.now() + SESSION_TTL),
    })
    .where(eq(sessionsTable.sid, sid));
}

export async function deleteSession(sid: string): Promise<void> {
  await db.delete(sessionsTable).where(eq(sessionsTable.sid, sid));
}

export async function clearSession(
  res: Response,
  sid?: string,
): Promise<void> {
  if (sid) await deleteSession(sid);
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export function getSessionId(req: Request): string | undefined {
  const authHeader = req.headers["authorization"];
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return req.cookies?.[SESSION_COOKIE];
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

export async function getOrCreateUser(replitUser: {
  id: string;
  name: string;
  email?: string | null;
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
  const email = replitUser.email || `replit-${replitUser.id}@replit.user`;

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

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }
  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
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

export function generateReferralCode(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
  const rand = crypto.randomBytes(3).toString("hex");
  return `${base}${rand}`;
}
