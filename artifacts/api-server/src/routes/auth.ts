import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { usersTable, transactionsTable, commissionsTable, forgotPasswordRequestsTable, walletsTable, notificationsTable } from "@workspace/db/schema";
import { eq, sum, count, desc, gte, and, sql, or } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";
import {
  clearSession,
  getSessionId,
  createSession,
  generateReferralCode,
  requireAuth,
  requireRole,
  syncWalletBalance,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
  type AuthenticatedRequest,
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
  rememberMe: z.boolean().optional(),
});

const REMEMBER_ME_TTL = 30 * 24 * 60 * 60 * 1000;

function setSessionCookie(res: Response, sid: string, maxAge?: number) {
  res.cookie(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: maxAge ?? SESSION_TTL,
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
  if (role === "retail") {
    if (!referralCode) {
      res.status(400).json({ error: "Bad Request", message: "كود الإحالة مطلوب للتسجيل كتاجر تجزئة — يرجى الحصول عليه من تاجر الجملة الخاص بك" });
      return;
    }
    const [referrer] = await db
      .select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode))
      .limit(1);
    if (!referrer || referrer.role !== "wholesale") {
      res.status(400).json({ error: "Bad Request", message: "كود الإحالة غير صحيح أو غير موجود — تأكد من الكود مع تاجر الجملة" });
      return;
    }
    referredById = referrer.id;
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
      profileComplete: false,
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

  const { emailOrPhone, password, rememberMe } = parsed.data;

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
  const cookieTTL = rememberMe ? REMEMBER_ME_TTL : SESSION_TTL;
  setSessionCookie(res, sid, cookieTTL);

  const { passwordHash: _, ...safeUser } = user;
  res.json({ user: safeUser });
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.json({ success: true });
});

router.patch("/auth/change-password", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const schema = z.object({
    currentPassword: z.string().min(1, "كلمة المرور الحالية مطلوبة"),
    newPassword: z.string().min(8, "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل"),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.errors[0]?.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id)).limit(1);
  if (!user?.passwordHash) {
    res.status(400).json({ error: "Bad Request", message: "الحساب لا يحتوي على كلمة مرور" });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Unauthorized", message: "كلمة المرور الحالية غير صحيحة" });
    return;
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db.update(usersTable).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(usersTable.id, req.user.id));

  res.json({ success: true, message: "تم تغيير كلمة المرور بنجاح" });
});

router.patch("/auth/settings/pin", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const schema = z.object({
    pinEnabled: z.boolean(),
    pinCode: z.string().length(4).regex(/^\d{4}$/, "PIN يجب أن يكون 4 أرقام").optional().nullable(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.errors[0]?.message || "بيانات غير صحيحة" });
    return;
  }

  const { pinEnabled, pinCode } = parsed.data;

  if (pinEnabled && !pinCode) {
    res.status(400).json({ error: "Bad Request", message: "يجب إدخال رمز PIN من 4 أرقام لتفعيل هذه الميزة" });
    return;
  }

  const pinHash = pinCode ? await bcrypt.hash(pinCode, 10) : null;

  await db
    .update(usersTable)
    .set({
      pinEnabled,
      pinCode: pinEnabled ? pinHash : null,
      updatedAt: new Date(),
    })
    .where(eq(usersTable.id, req.user.id));

  res.json({ success: true, pinEnabled, message: pinEnabled ? "تم تفعيل رمز PIN" : "تم تعطيل رمز PIN" });
});

router.post("/auth/verify-pin", async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { pin } = req.body as { pin: string };
  if (!pin || !/^\d{4}$/.test(pin)) {
    res.status(400).json({ error: "Bad Request", message: "رمز PIN غير صحيح" });
    return;
  }

  const [user] = await db.select({ pinCode: usersTable.pinCode, pinEnabled: usersTable.pinEnabled })
    .from(usersTable).where(eq(usersTable.id, req.user.id)).limit(1);

  if (!user?.pinEnabled || !user.pinCode) {
    res.json({ valid: true });
    return;
  }

  const valid = await bcrypt.compare(pin, user.pinCode);
  if (!valid) {
    res.status(401).json({ error: "InvalidPin", message: "رمز PIN غير صحيح. حاول مرة أخرى." });
    return;
  }

  res.json({ valid: true, message: "تم التحقق من رمز PIN" });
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
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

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

  const monthlyData = monthlyVolume.map((m) => {
    const [, monthNum] = m.month.split("-");
    const monthNames = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
    return { month: monthNames[parseInt(monthNum) - 1] ?? m.month, amount: Math.abs(parseFloat(m.total ?? "0")) };
  });

  const [todayTx] = await db
    .select({ todayCount: count(), todaySpent: sum(transactionsTable.amount) })
    .from(transactionsTable)
    .where(and(eq(transactionsTable.userId, user.id), gte(transactionsTable.createdAt, todayStart)));

  let todayCommissions = "0";
  if (user.role === "wholesale" || user.role === "admin") {
    const [tc] = await db
      .select({ earned: sum(commissionsTable.amount) })
      .from(commissionsTable)
      .where(and(eq(commissionsTable.wholesaleId, user.id), gte(commissionsTable.createdAt, todayStart)));
    todayCommissions = tc?.earned ?? "0";
  }

  const todayTxRows = await db
    .select({ metadata: transactionsTable.metadata })
    .from(transactionsTable)
    .where(and(eq(transactionsTable.userId, user.id), gte(transactionsTable.createdAt, todayStart)));

  let todayProfit = 0;
  for (const row of todayTxRows) {
    if (!row.metadata) continue;
    try {
      const meta = JSON.parse(String(row.metadata)) as { profit?: number };
      if (typeof meta.profit === "number" && meta.profit > 0) todayProfit += meta.profit;
    } catch {}
  }

  const fromRetailTxRows = await db
    .select({ amount: transactionsTable.amount })
    .from(transactionsTable)
    .where(and(
      eq(transactionsTable.userId, user.id),
      eq(transactionsTable.type, "commission_credit"),
      gte(transactionsTable.createdAt, todayStart)
    ));
  const fromRetailProfit = fromRetailTxRows.reduce((s, r) => s + parseFloat(String(r.amount ?? "0")), 0);
  const totalTodayProfit = (todayProfit + fromRetailProfit).toFixed(2);

  const [freshUser] = await db.select({ balance: usersTable.balance }).from(usersTable).where(eq(usersTable.id, user.id)).limit(1);

  res.json({
    totalBalance: freshUser?.balance ?? user.balance,
    totalTransactions: txStats?.txCount ?? 0,
    totalCommissions: commissionStats?.totalEarned ?? "0",
    totalSpent: txStats?.totalSpent ?? "0",
    todayTransactions: todayTx?.todayCount ?? 0,
    todaySpent: Math.abs(parseFloat(todayTx?.todaySpent ?? "0")).toFixed(2),
    todayCommissions,
    todayProfit: totalTodayProfit,
    recentTransactions: recentTx,
    monthlyData,
  });
});

router.get("/markup/config", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
    if (!user) return res.status(404).json({ error: "Not found" });
    res.json({ markupConfig: user.markupConfig ?? { flexy: 5, iptv: 5, games: 5, default: 5 } });
  } catch (err) {
    req.log?.error({ err }, "Failed to get markup config");
    res.status(500).json({ error: "Internal server error" });
  }
});

const VALID_MARKUPS = [2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

router.patch("/markup/config", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { flexy, iptv, games } = req.body as { flexy?: number; iptv?: number; games?: number };

    const validate = (v: unknown) =>
      v !== undefined && (VALID_MARKUPS.includes(Number(v)) || Number(v) === 0);

    const newConfig: Record<string, number> = {};
    if (flexy !== undefined && validate(flexy)) newConfig.flexy = Number(flexy);
    if (iptv !== undefined && validate(iptv)) newConfig.iptv = Number(iptv);
    if (games !== undefined && validate(games)) newConfig.games = Number(games);

    const [current] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
    const merged = { ...((current.markupConfig as object) ?? {}), ...newConfig };

    const [updated] = await db
      .update(usersTable)
      .set({ markupConfig: merged, updatedAt: new Date() })
      .where(eq(usersTable.id, req.user!.id))
      .returning();

    res.json({ markupConfig: updated.markupConfig, message: "تم حفظ هوامش الربح بنجاح" });
  } catch (err) {
    req.log?.error({ err }, "Failed to update markup config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/retail-price-config", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
    if (!user) return res.status(404).json({ error: "Not found" });

    const defaultCostPrices = {
      flexy: { 100: 98, 500: 480, 1000: 950, 2000: 1950 },
      cards_mobile: { 100: 98, 500: 480, 1000: 980, 2000: 1950 },
      idoom_cards: { 500: 480, 1000: 970, 1500: 1450, 2000: 1950 },
      idoom_direct: { 500: 480, 1000: 980, 2000: 1950 },
    };

    const defaultRetailPrices = {
      flexy: { 100: 99, 500: 490, 1000: 960, 2000: 1960 },
      cards_mobile: { 100: 99, 500: 490, 1000: 990, 2000: 1960 },
      idoom_cards: { 500: 490, 1000: 980, 1500: 1460, 2000: 1960 },
      idoom_direct: { 500: 490, 1000: 990, 2000: 1960 },
    };

    res.json({
      costPrices: defaultCostPrices,
      retailPriceConfig: (user.retailPriceConfig as object) ?? defaultRetailPrices,
    });
  } catch (err) {
    req.log?.error({ err }, "Failed to get retail price config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/retail-price-config", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user!.role !== "wholesale" && req.user!.role !== "admin") {
      return res.status(403).json({ error: "Forbidden", message: "فقط تجار الجملة يمكنهم تعديل هوامش التجزئة" });
    }

    const config = req.body as Record<string, Record<string, number>>;
    const allowed = ["flexy", "cards_mobile", "idoom_cards", "idoom_direct"];
    const sanitized: Record<string, Record<string, number>> = {};
    for (const key of allowed) {
      if (config[key] && typeof config[key] === "object") {
        sanitized[key] = {};
        for (const [denom, price] of Object.entries(config[key])) {
          const p = Number(price);
          if (!isNaN(p) && p > 0) sanitized[key][denom] = p;
        }
      }
    }

    const [updated] = await db
      .update(usersTable)
      .set({ retailPriceConfig: sanitized, updatedAt: new Date() } as Record<string, unknown>)
      .where(eq(usersTable.id, req.user!.id))
      .returning();

    res.json({ retailPriceConfig: updated.retailPriceConfig, message: "تم حفظ أسعار التجزئة بنجاح" });
  } catch (err) {
    req.log?.error({ err }, "Failed to update retail price config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/auth/forgot-password", async (req: Request, res: Response) => {
  const { emailOrPhone } = req.body as { emailOrPhone: string };
  if (!emailOrPhone?.trim()) {
    res.status(400).json({ error: "Bad Request", message: "يرجى إدخال البريد الإلكتروني أو رقم الهاتف" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(or(eq(usersTable.email, emailOrPhone.trim()), eq(usersTable.phone, emailOrPhone.trim())))
    .limit(1);

  if (!user) {
    res.json({ success: true, message: "إذا كان الحساب موجوداً، سيتم معالجة طلبك" });
    return;
  }

  await db.insert(forgotPasswordRequestsTable).values({
    id: crypto.randomUUID(),
    userId: user.id,
    phone: user.phone,
    email: user.email,
    role: user.role,
    isResolved: false,
  });

  if (user.role === "wholesale") {
    res.json({
      success: true,
      message: "تم إرسال طلبك إلى المطور. سيتواصل معك عبر واتساب خلال 24 ساعة.",
    });
  } else {
    const [wholesaler] = user.referredBy
      ? await db.select().from(usersTable).where(eq(usersTable.id, user.referredBy)).limit(1)
      : [];

    await db.insert(notificationsTable).values({
      id: crypto.randomUUID(),
      userId: wholesaler?.id ?? user.id,
      type: "system",
      title: "طلب استرداد كلمة المرور",
      message: `${user.name} يطلب مساعدة لاسترداد كلمة المرور. تواصل معه على: ${user.phone ?? user.email}`,
      isRead: false,
    });

    res.json({
      success: true,
      message: "تم إرسال طلبك. تواصل مع تاجر الجملة الخاص بك أو المطور.",
    });
  }
});

router.patch("/auth/complete-profile", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    wilaya: z.string().min(1, "الولاية مطلوبة"),
    municipality: z.string().min(1, "البلدية مطلوبة"),
    address: z.string().min(5, "العنوان الكامل مطلوب (5 أحرف على الأقل)"),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request", message: parsed.error.errors[0]?.message });
    return;
  }

  const { wilaya, municipality, address } = parsed.data;

  await db.update(usersTable).set({
    wilaya, municipality, address,
    profileComplete: true,
    updatedAt: new Date(),
  }).where(eq(usersTable.id, req.user!.id));

  res.json({ success: true, message: "تم حفظ بياناتك بنجاح" });
});

router.post("/wholesale/transfer", requireAuth, requireRole("wholesale"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const schema = z.object({
      targetUserId: z.string().min(1, "يرجى تحديد تاجر التجزئة"),
      amount: z.number().positive("يجب أن يكون المبلغ موجباً"),
      note: z.string().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", message: parsed.error.errors[0]?.message });
      return;
    }

    const { targetUserId, amount, note } = parsed.data;

    const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);
    if (!sender) { res.status(404).json({ error: "Not Found" }); return; }

    if (parseFloat(sender.balance) < amount) {
      res.status(400).json({ error: "Bad Request", message: `رصيدك غير كافٍ. رصيدك الحالي: ${parseFloat(sender.balance).toFixed(2)} DA` });
      return;
    }

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, targetUserId)).limit(1);
    if (!target || target.role !== "retail") {
      res.status(404).json({ error: "Not Found", message: "تاجر التجزئة غير موجود" });
      return;
    }

    if (target.referredBy !== req.user!.id) {
      res.status(403).json({ error: "Forbidden", message: "لا يمكنك تحويل رصيد لتاجر تجزئة ليس ضمن شبكتك" });
      return;
    }

    const [updatedSender] = await db.update(usersTable).set({
      balance: sql`${usersTable.balance} - ${amount.toFixed(2)}`,
      updatedAt: new Date(),
    }).where(eq(usersTable.id, sender.id)).returning();

    const [updatedTarget] = await db.update(usersTable).set({
      balance: sql`${usersTable.balance} + ${amount.toFixed(2)}`,
      updatedAt: new Date(),
    }).where(eq(usersTable.id, targetUserId)).returning();

    await syncWalletBalance(sender.id, updatedSender.balance);
    await syncWalletBalance(targetUserId, updatedTarget.balance);

    const txDesc = note ? `${note}` : `تحويل رصيد من ${sender.name}`;
    await db.insert(transactionsTable).values([
      {
        id: crypto.randomUUID(), userId: sender.id, type: "transfer_out",
        amount: `-${amount.toFixed(2)}`,
        description: `تحويل ${amount.toFixed(2)} DA إلى ${target.name}${note ? ` — ${note}` : ""}`,
        status: "completed",
      },
      {
        id: crypto.randomUUID(), userId: targetUserId, type: "transfer_in",
        amount: amount.toFixed(2),
        description: txDesc,
        status: "completed",
      },
    ]);

    await db.insert(notificationsTable).values({
      id: crypto.randomUUID(),
      userId: targetUserId,
      type: "transaction",
      title: "تم شحن رصيدك",
      message: `تمت إضافة ${amount.toFixed(2)} DA إلى رصيدك من ${sender.name}. رصيدك الحالي: ${updatedTarget.balance} DA`,
      isRead: false,
    });

    const { passwordHash: _s, ...safeSender } = updatedSender;
    res.json({
      success: true,
      message: `تم تحويل ${amount.toFixed(2)} DA إلى ${target.name} بنجاح`,
      senderBalance: updatedSender.balance,
      sender: safeSender,
    });
  } catch (err) {
    req.log?.error({ err }, "Failed to transfer balance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/wholesale/retail-users", requireAuth, requireRole("wholesale"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const retailers = await db.select().from(usersTable)
      .where(and(eq(usersTable.referredBy, req.user!.id), eq(usersTable.role, "retail")))
      .orderBy(desc(usersTable.createdAt));

    const safe = retailers.map(({ passwordHash: _ph, ...u }) => u);
    res.json({ users: safe, total: safe.length });
  } catch (err) {
    req.log?.error({ err }, "Failed to list retail users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/forgot-password-requests", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const requests = await db.select({
      id: forgotPasswordRequestsTable.id,
      userId: forgotPasswordRequestsTable.userId,
      phone: forgotPasswordRequestsTable.phone,
      email: forgotPasswordRequestsTable.email,
      role: forgotPasswordRequestsTable.role,
      isResolved: forgotPasswordRequestsTable.isResolved,
      createdAt: forgotPasswordRequestsTable.createdAt,
      userName: usersTable.name,
      userShopName: usersTable.shopName,
    })
    .from(forgotPasswordRequestsTable)
    .leftJoin(usersTable, eq(forgotPasswordRequestsTable.userId, usersTable.id))
    .orderBy(desc(forgotPasswordRequestsTable.createdAt))
    .limit(50);

    res.json({ requests });
  } catch (err) {
    req.log?.error({ err }, "Failed to get forgot password requests");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/forgot-password-requests/:id/resolve", requireAuth, requireRole("admin"), async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  await db.update(forgotPasswordRequestsTable).set({ isResolved: true, resolvedAt: new Date() }).where(eq(forgotPasswordRequestsTable.id, id));
  res.json({ success: true });
});

export default router;
