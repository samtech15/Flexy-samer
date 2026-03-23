import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable } from "@workspace/db/schema";
import { eq, sum, count, desc, gte, and, sql, or } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";
import {
  clearSession,
  getSessionId,
  createSession,
  generateReferralCode,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from "../lib/auth";

const router: IRouter = Router();

const registerSchema = z.object({
  shopName: z.string().min(2, "اسم المحل مطلوب"),
  fullName: z.string().min(2, "الاسم الكامل مطلوب"),
  phone: z.string().min(9, "رقم الهاتف غير صحيح").regex(/^[0-9+\s]+$/, "رقم الهاتف غير صحيح"),
  email: z.string().email("البريد الإلكتروني غير صحيح"),
  password: z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل"),
  role: z.enum(["wholesale", "retail"]).default("retail"),
  referralCode: z.string().nullable().optional(),
});

const loginSchema = z.object({
  emailOrPhone: z.string().min(1, "البريد الإلكتروني أو رقم الهاتف مطلوب"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
});

function setSessionCookie(res: Response, sid: string) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

router.get("/auth/user", (req: Request, res: Response) => {
  if (req.user) {
    const { passwordHash: _, ...safeUser } = req.user as typeof usersTable.$inferSelect & { passwordHash?: string | null };
    res.json({ user: safeUser });
  } else {
    res.json({ user: null });
  }
});

router.get("/auth/me", (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized", message: "Not authenticated" });
    return;
  }
  const { passwordHash: _, ...safeUser } = req.user as typeof usersTable.$inferSelect & { passwordHash?: string | null };
  res.json(safeUser);
});

router.post("/auth/register", async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstError = parsed.error.errors[0];
    res.status(400).json({ error: "Invalid request", message: firstError?.message || "بيانات غير صحيحة" });
    return;
  }

  const { shopName, fullName, phone, email, password, role, referralCode } = parsed.data;

  const existingByEmail = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existingByEmail.length > 0) {
    res.status(409).json({ error: "Conflict", message: "البريد الإلكتروني مستخدم بالفعل" });
    return;
  }

  const existingByPhone = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.phone, phone)).limit(1);
  if (existingByPhone.length > 0) {
    res.status(409).json({ error: "Conflict", message: "رقم الهاتف مستخدم بالفعل" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const id = crypto.randomUUID();
  const referralCodeGenerated = generateReferralCode(fullName);

  let referredById: string | undefined;
  if (role === "retail" && referralCode) {
    const [referrer] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);
    if (referrer && referrer.role === "wholesale") {
      referredById = referrer.id;
    }
  }

  const [newUser] = await db
    .insert(usersTable)
    .values({
      id,
      name: fullName,
      email,
      shopName,
      phone,
      passwordHash,
      role,
      balance: "0",
      referralCode: referralCodeGenerated,
      referredBy: referredById,
      commissionRate: "2",
      isActive: false,
      profileComplete: true,
    })
    .returning();

  const { passwordHash: __, ...safeUser } = newUser;
  res.status(201).json({ user: safeUser, pendingActivation: true });
});

router.post("/auth/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstError = parsed.error.errors[0];
    res.status(400).json({ error: "Invalid request", message: firstError?.message || "بيانات غير صحيحة" });
    return;
  }

  const { emailOrPhone, password } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      or(
        eq(usersTable.email, emailOrPhone),
        eq(usersTable.phone, emailOrPhone),
      ),
    )
    .limit(1);

  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Unauthorized", message: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
    return;
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    res.status(401).json({ error: "Unauthorized", message: "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
    return;
  }

  if (!user.isActive) {
    let message = "الحساب موقوف. يرجى التواصل مع الإدارة";
    if (user.role === "wholesale") {
      message = "حسابك في انتظار التفعيل من المطور. يرجى التواصل معه.";
    } else if (user.role === "retail") {
      message = "حسابك في انتظار التفعيل من بائع الجملة الخاص بك.";
    }
    res.status(403).json({ error: "PendingActivation", message });
    return;
  }

  const sessionData: SessionData = { userId: user.id };
  const sid = await createSession(sessionData);
  setSessionCookie(res, sid);

  const { passwordHash: _, ...safeUser } = user;
  res.json({ user: safeUser });
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.json({ success: true });
});

router.get("/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.redirect("/");
});

router.put("/auth/profile", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const schema = z.object({
    shopName: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    phone: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  await db
    .update(usersTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(usersTable.id, req.user.id));

  res.json({ success: true });
});

router.get("/dashboard/stats", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = req.user;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [txStats] = await db
    .select({
      totalSpent: sum(transactionsTable.amount),
      txCount: count(),
    })
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, user.id),
        gte(transactionsTable.createdAt, thirtyDaysAgo),
      ),
    );

  let commissionStats = null;
  if (user.role === "wholesale" || user.role === "admin") {
    const [cs] = await db
      .select({
        totalEarned: sum(commissionsTable.amount),
        commissionCount: count(),
      })
      .from(commissionsTable)
      .where(
        and(
          eq(commissionsTable.wholesaleId, user.id),
          gte(commissionsTable.createdAt, thirtyDaysAgo),
        ),
      );
    commissionStats = cs;
  }

  const recentTx = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, user.id))
    .orderBy(desc(transactionsTable.createdAt))
    .limit(10);

  const monthlyVolume = await db
    .select({ month: sql<string>`to_char(${transactionsTable.createdAt}, 'YYYY-MM')`, total: sum(transactionsTable.amount) })
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, user.id))
    .groupBy(sql`to_char(${transactionsTable.createdAt}, 'YYYY-MM')`)
    .orderBy(sql`to_char(${transactionsTable.createdAt}, 'YYYY-MM')`)
    .limit(12);

  res.json({
    balance: user.balance,
    totalSpent: txStats?.totalSpent ?? "0",
    txCount: txStats?.txCount ?? 0,
    commissionStats,
    recentTransactions: recentTx,
    monthlyVolume,
  });
});

export default router;
