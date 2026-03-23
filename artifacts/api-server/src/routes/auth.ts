import * as oidcLib from "openid-client";
import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, desc, gte, and, sql } from "drizzle-orm";
import { z } from "zod";
import {
  clearSession,
  getOidcConfig,
  getSessionId,
  createSession,
  getOrCreateUser,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from "../lib/auth";

const OIDC_COOKIE_TTL = 10 * 60 * 1000;

const router: IRouter = Router();

const registerSchema = z.object({
  role: z.enum(["wholesale", "retail"]).optional().default("retail"),
  referralCode: z.string().nullable().optional(),
  shopName: z.string().min(1).optional(),
  phone: z.string().min(8).optional(),
  fullName: z.string().min(1).optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
});

function getOrigin(req: Request): string {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers["host"] || "localhost";
  return `${proto}://${host}`;
}

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

function setOidcCookie(res: Response, name: string, value: string) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: OIDC_COOKIE_TTL,
  });
}

function getSafeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

router.get("/auth/user", (req: Request, res: Response) => {
  res.json({ user: req.user ?? null });
});

router.get("/auth/me", (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }
  res.json(req.user);
});

router.get("/login", async (req: Request, res: Response) => {
  try {
    const config = await getOidcConfig();
    const callbackUrl = `${getOrigin(req)}/api/callback`;
    const returnTo = getSafeReturnTo(req.query.returnTo);

    const state = oidcLib.randomState();
    const nonce = oidcLib.randomNonce();
    const codeVerifier = oidcLib.randomPKCECodeVerifier();
    const codeChallenge = await oidcLib.calculatePKCECodeChallenge(codeVerifier);

    const redirectTo = oidcLib.buildAuthorizationUrl(config, {
      redirect_uri: callbackUrl,
      scope: "openid email profile offline_access",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      nonce,
    });

    setOidcCookie(res, "code_verifier", codeVerifier);
    setOidcCookie(res, "nonce", nonce);
    setOidcCookie(res, "state", state);
    setOidcCookie(res, "return_to", returnTo);

    res.redirect(redirectTo.href);
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to initiate login" });
  }
});

router.get("/callback", async (req: Request, res: Response) => {
  try {
    const config = await getOidcConfig();
    const callbackUrl = `${getOrigin(req)}/api/callback`;

    const codeVerifier = req.cookies?.code_verifier;
    const nonce = req.cookies?.nonce;
    const expectedState = req.cookies?.state;
    const returnTo = getSafeReturnTo(req.cookies?.return_to);

    if (!codeVerifier || !expectedState) {
      res.redirect("/api/login");
      return;
    }

    const currentUrl = new URL(
      `${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`,
    );

    let tokens: oidcLib.TokenEndpointResponse & oidcLib.TokenEndpointResponseHelpers;
    try {
      tokens = await oidcLib.authorizationCodeGrant(config, currentUrl, {
        pkceCodeVerifier: codeVerifier,
        expectedNonce: nonce,
        expectedState,
        idTokenExpected: true,
      });
    } catch {
      res.redirect("/api/login");
      return;
    }

    const claims = tokens.claims();
    if (!claims?.sub) {
      res.redirect("/api/login");
      return;
    }

    const dbUser = await getOrCreateUser({
      id: claims.sub,
      name: (claims.name as string | undefined) || (claims.preferred_username as string | undefined) || "مستخدم",
      email: claims.email as string | undefined,
    });

    const now = Math.floor(Date.now() / 1000);
    const sessionData: SessionData = {
      userId: dbUser.id,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : claims.exp,
    };

    const sid = await createSession(sessionData);
    setSessionCookie(res, sid);

    res.redirect(returnTo || "/");
  } catch (err) {
    console.error("Callback error:", err);
    res.redirect("/api/login");
  }
});

router.get("/logout", async (req: Request, res: Response) => {
  try {
    const sid = getSessionId(req);
    await clearSession(res, sid);

    const config = await getOidcConfig();
    const logoutUrl = oidcLib.buildEndSessionUrl(config, {
      post_logout_redirect_uri: `${getOrigin(req)}/`,
    });

    res.redirect(logoutUrl.href);
  } catch {
    res.redirect("/");
  }
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.json({ success: true });
});

router.post("/auth/register", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.message });
    return;
  }

  const user = req.user;
  const { role, referralCode, shopName, phone, fullName } = parsed.data;

  const updateData: Partial<typeof usersTable.$inferInsert> = {
    profileComplete: true,
    updatedAt: new Date(),
  };

  if (shopName) updateData.shopName = shopName;
  if (phone) updateData.phone = phone;
  if (fullName) updateData.name = fullName;

  if (role === "wholesale" && user.role !== "admin") {
    updateData.role = "wholesale";
  }

  if (referralCode && !user.referredBy) {
    const [referrer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);

    if (referrer && referrer.role === "wholesale" && referrer.id !== user.id) {
      updateData.referredBy = referrer.id;
    }
  }

  await db.update(usersTable).set(updateData).where(eq(usersTable.id, user.id));

  const [updatedUser] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, user.id))
    .limit(1);

  res.json(updatedUser ?? user);
});

router.patch("/auth/profile", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = req.user;
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.message });
    return;
  }
  const { name } = parsed.data;
  const updateData: Partial<typeof usersTable.$inferInsert> = { updatedAt: new Date() };
  if (name !== undefined) updateData.name = name;

  const [updated] = await db
    .update(usersTable)
    .set(updateData)
    .where(eq(usersTable.id, user.id))
    .returning();

  res.json(updated ?? user);
});

router.get("/dashboard/stats", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }

  const user = req.user;

  try {
    const isAdmin = user.role === "admin";

    const recentTransactions = isAdmin
      ? await db.select().from(transactionsTable).orderBy(desc(transactionsTable.createdAt)).limit(5)
      : await db.select().from(transactionsTable).where(eq(transactionsTable.userId, user.id)).orderBy(desc(transactionsTable.createdAt)).limit(5);

    const [{ txCount }] = isAdmin
      ? await db.select({ txCount: count() }).from(transactionsTable)
      : await db.select({ txCount: count() }).from(transactionsTable).where(eq(transactionsTable.userId, user.id));

    let totalCommissions = "0";
    let totalUsers = 0;

    if (isAdmin) {
      const [{ userCount }] = await db.select({ userCount: count() }).from(usersTable);
      totalUsers = userCount;

      const [commSum] = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable);
      totalCommissions = commSum.total ?? "0";
    } else if (user.role === "wholesale") {
      const [{ retailCount }] = await db
        .select({ retailCount: count() })
        .from(usersTable)
        .where(eq(usersTable.referredBy, user.id));
      totalUsers = retailCount;

      const [commSum] = await db
        .select({ total: sum(commissionsTable.amount) })
        .from(commissionsTable)
        .where(eq(commissionsTable.wholesaleId, user.id));
      totalCommissions = commSum.total ?? "0";
    }

    const now = new Date();
    const monthlyData: { month: string; amount: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleString("default", { month: "short" });

      const baseConditions = [
        gte(transactionsTable.createdAt, start),
        sql`${transactionsTable.createdAt} < ${end}`,
      ];

      if (!isAdmin) {
        baseConditions.push(eq(transactionsTable.userId, user.id) as ReturnType<typeof eq>);
      }

      const [{ total }] = await db
        .select({ total: sum(transactionsTable.amount) })
        .from(transactionsTable)
        .where(and(...baseConditions));

      monthlyData.push({ month: label, amount: parseFloat(total ?? "0") });
    }

    res.json({
      totalBalance: user.balance,
      totalTransactions: txCount,
      totalCommissions,
      totalUsers,
      recentTransactions,
      monthlyData,
    });
  } catch (err) {
    console.error("Dashboard stats error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
