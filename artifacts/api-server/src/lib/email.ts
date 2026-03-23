import nodemailer from "nodemailer";

const smtpConfigured =
  process.env.SMTP_HOST &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS;

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST!,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER!,
        pass: process.env.SMTP_PASS!,
      },
    })
  : null;

export async function sendActivationEmail(opts: {
  toEmail: string;
  toName: string;
  shopName?: string | null;
  phone?: string | null;
  tempPassword?: string | null;
}) {
  const { toEmail, toName, shopName, phone, tempPassword } = opts;

  const passwordLine = tempPassword
    ? `<p><strong>كلمة المرور الجديدة:</strong> <code style="background:#f0f0f0;padding:2px 8px;border-radius:4px;font-family:monospace;">${tempPassword}</code></p>`
    : `<p><em>استخدم كلمة المرور التي اخترتها عند التسجيل.</em></p>`;

  const html = `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><style>
  body { font-family: 'Segoe UI', Arial, sans-serif; background:#f5f5f5; margin:0; padding:0; direction:rtl; }
  .container { max-width:560px; margin:40px auto; background:#fff; border-radius:12px; overflow:hidden; box-shadow:0 2px 12px rgba(0,0,0,.1); }
  .header { background:linear-gradient(135deg,#22c55e,#16a34a); padding:32px 24px; text-align:center; color:#fff; }
  .header h1 { margin:0; font-size:22px; }
  .header p { margin:6px 0 0; opacity:.85; font-size:14px; }
  .body { padding:28px 32px; color:#222; line-height:1.7; }
  .badge { display:inline-block; background:#dcfce7; color:#16a34a; padding:4px 14px; border-radius:999px; font-weight:700; margin-bottom:16px; font-size:13px; }
  .info-box { background:#f8fafb; border:1px solid #e5e7eb; border-radius:8px; padding:16px 20px; margin:16px 0; }
  .info-box p { margin:6px 0; font-size:14px; }
  .btn { display:inline-block; background:#22c55e; color:#fff; text-decoration:none; padding:12px 28px; border-radius:8px; font-weight:700; margin:18px 0 8px; font-size:15px; }
  .footer { background:#f0fdf4; padding:14px 24px; text-align:center; font-size:12px; color:#6b7280; border-top:1px solid #e5e7eb; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🎉 تم تفعيل حسابك!</h1>
    <p>مرحباً بك في منصة سامر فليكسي DZ</p>
  </div>
  <div class="body">
    <div class="badge">✅ الحساب مفعّل</div>
    <p>مرحباً <strong>${toName}</strong>،</p>
    <p>يسعدنا إخبارك بأن حسابك على منصة <strong>سامر فليكسي DZ</strong> قد تم تفعيله بنجاح. يمكنك الآن تسجيل الدخول والبدء في استخدام الخدمات.</p>
    
    <div class="info-box">
      <p><strong>📧 البريد الإلكتروني:</strong> ${toEmail}</p>
      ${shopName ? `<p><strong>🏪 اسم المحل:</strong> ${shopName}</p>` : ""}
      ${phone ? `<p><strong>📱 رقم الهاتف:</strong> ${phone}</p>` : ""}
      ${passwordLine}
    </div>

    <a class="btn" href="${process.env.APP_URL || "https://your-app.replit.app"}">تسجيل الدخول الآن →</a>

    <p style="font-size:13px;color:#6b7280;margin-top:20px;">إذا واجهت أي مشكلة، يرجى التواصل مع المشرف.</p>
  </div>
  <div class="footer">© 2025 سامر فليكسي DZ — جميع الحقوق محفوظة</div>
</div>
</body>
</html>`;

  const text = `مرحباً ${toName}،\n\nتم تفعيل حسابك على سامر فليكسي DZ.\nالبريد الإلكتروني: ${toEmail}\n${tempPassword ? `كلمة المرور الجديدة: ${tempPassword}\n` : "استخدم كلمة المرور التي اخترتها عند التسجيل.\n"}\nرابط الدخول: ${process.env.APP_URL || "https://your-app.replit.app"}`;

  if (!transporter) {
    console.log("[EMAIL NOT SENT - SMTP not configured]", { toEmail, toName });
    return { sent: false, preview: { to: toEmail, subject: "تم تفعيل حسابك - سامر فليكسي DZ", text } };
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || `"سامر فليكسي DZ" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "🎉 تم تفعيل حسابك - سامر فليكسي DZ",
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error("[EMAIL ERROR]", err);
    return { sent: false, error: String(err) };
  }
}
